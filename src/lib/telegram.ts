import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { echapperHtml } from "@/lib/html";
import { formaterMontant } from "@/lib/facture";

// Notifications Telegram : un seul bot pour l'application (TELEGRAM_BOT_TOKEN),
// chaque compte y relie sa propre conversation depuis les paramètres.

const API = "https://api.telegram.org";
// Un message Telegram est limité à 4096 caractères : on garde de la marge pour les balises
const LONGUEUR_MAX = 3500;
// Durée de validité d'un lien de liaison
const VALIDITE_CODE_SECONDES = 30 * 60;

export function jetonTelegram(): string | null {
  return process.env.TELEGRAM_BOT_TOKEN?.trim() || null;
}

function signer(jeton: string, texte: string): Buffer {
  return createHmac("sha256", jeton).update(texte).digest();
}

// Secret que Telegram joint à chaque appel du webhook : dérivé du jeton, aucune variable de plus
export function secretWebhook(jeton: string): string {
  return signer(jeton, "webhook").toString("hex");
}

export function secretsIdentiques(recu: string | null, attendu: string): boolean {
  if (!recu) return false;

  const a = Buffer.from(recu);
  const b = Buffer.from(attendu);

  return a.length === b.length && timingSafeEqual(a, b);
}

// Code de liaison placé dans le lien t.me/<bot>?start=<code> : identifiant du compte,
// date d'expiration et signature. Telegram n'accepte que 64 caractères parmi A-Z a-z 0-9 _ -
export function creerCodeLiaison(userId: string, jeton: string, maintenant = new Date()): string {
  const identifiant = Buffer.from(userId.replaceAll("-", ""), "hex").toString("base64url");
  const expiration = (Math.floor(maintenant.getTime() / 1000) + VALIDITE_CODE_SECONDES)
    .toString(36)
    .padStart(7, "0");
  const signature = signer(jeton, `liaison:${identifiant}${expiration}`)
    .subarray(0, 16)
    .toString("base64url");

  return `${identifiant}${expiration}${signature}`;
}

// Rend l'identifiant du compte, ou null si le code est faux, modifié ou expiré
export function lireCodeLiaison(code: string, jeton: string, maintenant = new Date()): string | null {
  if (!/^[A-Za-z0-9_-]{51}$/.test(code)) return null;

  const identifiant = code.slice(0, 22);
  const expiration = code.slice(22, 29);
  const signature = code.slice(29);
  const attendue = signer(jeton, `liaison:${identifiant}${expiration}`)
    .subarray(0, 16)
    .toString("base64url");

  if (!secretsIdentiques(signature, attendue)) return null;
  if (parseInt(expiration, 36) < Math.floor(maintenant.getTime() / 1000)) return null;

  const hex = Buffer.from(identifiant, "base64url").toString("hex");
  if (hex.length !== 32) return null;

  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

// --- Liaison d'un compte : rangée dans les métadonnées du compte, réservées au serveur ---

// resume_le : jour du dernier passage de la tournée ; resume_empreinte : empreinte du dernier point envoyé
export type LiaisonTelegram = { chat_id: string; resume_le?: string; resume_empreinte?: string };

export function lireLiaison(appMetadata: Record<string, unknown> | undefined): LiaisonTelegram | null {
  const liaison = appMetadata?.telegram as Partial<LiaisonTelegram> | null | undefined;

  if (!liaison || typeof liaison.chat_id !== "string" || liaison.chat_id === "") return null;

  return {
    chat_id: liaison.chat_id,
    resume_le: liaison.resume_le,
    ...(typeof liaison.resume_empreinte === "string" ? { resume_empreinte: liaison.resume_empreinte } : {}),
  };
}

// Le point du matin n'est renvoyé que s'il diffère du dernier envoyé : on compare leurs empreintes
export function empreinteResume(resume: string): string {
  return createHash("sha256").update(resume).digest("hex").slice(0, 16);
}

export function resumeANouveau(resume: string | null, liaison: LiaisonTelegram): boolean {
  return resume !== null && empreinteResume(resume) !== liaison.resume_empreinte;
}

// --- Mise en forme des messages ---

export type Lien = { libelle: string; url: string };
// Bouton qui agit directement depuis Telegram (au plus 64 octets de données)
export type Action = { libelle: string; donnees: string };

type Bouton = { text: string; url: string } | { text: string; callback_data: string };
export type Clavier = { inline_keyboard: Bouton[][] };

export const PREFIXE_VALIDER = "valider:";

export function composerMessage(sujet: string, texte: string): string {
  const corps = texte.length > LONGUEUR_MAX ? `${texte.slice(0, LONGUEUR_MAX).trimEnd()}…` : texte;

  return `<b>${echapperHtml(sujet)}</b>\n\n${echapperHtml(corps)}`;
}

// Telegram refuse les boutons dont le lien n'est pas public (localhost, adresse vide)
export function composerClavier(liens: Lien[], actions: Action[] = []): Clavier | undefined {
  const lignes: Bouton[][] = [
    ...actions.map((action) => [{ text: action.libelle, callback_data: action.donnees }]),
    ...liens
      .filter((lien) => lien.url.startsWith("https://"))
      .map((lien) => [{ text: lien.libelle, url: lien.url }]),
  ];

  return lignes.length > 0 ? { inline_keyboard: lignes } : undefined;
}

// Après une action faite depuis Telegram, on ne garde que les boutons qui ouvrent un lien
export function retirerActions(clavier: Clavier | undefined): Clavier {
  return {
    inline_keyboard: (clavier?.inline_keyboard ?? [])
      .map((ligne) => ligne.filter((bouton) => "url" in bouton))
      .filter((ligne) => ligne.length > 0),
  };
}

export type DonneesResume = {
  nombreEnRetard: number;
  enRetard: number;
  nombreAValider: number;
  // Échéances du jour, puis celles des 7 jours suivants (sans celles du jour)
  nombreEcheancesAujourdhui: number;
  echeancesAujourdhui: number;
  nombreEcheancesSemaine: number;
  echeancesSemaine: number;
  encaisseCeMois: number;
};

function pluriel(nombre: number, singulier: string, plurielMot = `${singulier}s`): string {
  return `${nombre} ${nombre > 1 ? plurielMot : singulier}`;
}

// Résumé du matin. Rien à signaler : pas de message, pour ne pas déranger inutilement.
export function composerResume(donnees: DonneesResume): string | null {
  const lignes: string[] = [];

  if (donnees.nombreEnRetard > 0) {
    lignes.push(
      `🔴 ${pluriel(donnees.nombreEnRetard, "facture")} en retard : ${formaterMontant(donnees.enRetard)}`
    );
  }

  if (donnees.nombreAValider > 0) {
    lignes.push(
      `✍️ ${pluriel(donnees.nombreAValider, "relance")} à valider`
    );
  }

  if (donnees.nombreEcheancesAujourdhui > 0) {
    lignes.push(
      `⏰ ${pluriel(donnees.nombreEcheancesAujourdhui, "échéance")} aujourd’hui : ${formaterMontant(donnees.echeancesAujourdhui)}`
    );
  }

  if (donnees.nombreEcheancesSemaine > 0) {
    lignes.push(
      `📅 ${pluriel(donnees.nombreEcheancesSemaine, "échéance")} dans les 7 jours : ${formaterMontant(donnees.echeancesSemaine)}`
    );
  }

  if (lignes.length === 0) return null;

  lignes.push(`💰 Encaissé ce mois-ci : ${formaterMontant(donnees.encaisseCeMois)}`);

  return lignes.join("\n");
}

// --- Appels à l'API de Telegram ---

export class ErreurTelegram extends Error {}

export async function appelerTelegram<T = unknown>(
  methode: string,
  corps: Record<string, unknown> = {}
): Promise<T> {
  const jeton = jetonTelegram();
  if (!jeton) throw new ErreurTelegram("TELEGRAM_BOT_TOKEN n'est pas définie.");

  const reponse = await fetch(`${API}/bot${jeton}/${methode}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(corps),
    signal: AbortSignal.timeout(10_000),
  });
  const resultat = (await reponse.json().catch(() => null)) as {
    ok?: boolean;
    result?: T;
    description?: string;
  } | null;

  if (!resultat?.ok) {
    // Jamais l'adresse appelée dans l'erreur : elle contient le jeton
    throw new ErreurTelegram(`Telegram a refusé ${methode} : ${resultat?.description ?? reponse.status}`);
  }

  return resultat.result as T;
}

export async function envoyerTelegram(chatId: string, html: string, clavier?: Clavier): Promise<void> {
  await appelerTelegram("sendMessage", {
    chat_id: chatId,
    text: html,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    ...(clavier ? { reply_markup: clavier } : {}),
  });
}

let nomDuBot: string | null = null;

// Nom d'utilisateur du bot, demandé une fois à Telegram puis gardé en mémoire
export async function lireNomDuBot(): Promise<string> {
  if (!nomDuBot) {
    const bot = await appelerTelegram<{ username: string }>("getMe");
    nomDuBot = bot.username;
  }

  return nomDuBot;
}

// Indique à Telegram où envoyer les messages reçus par le bot (sans effet hors d'une adresse publique)
export async function brancherWebhook(): Promise<boolean> {
  const jeton = jetonTelegram();
  const appUrl = process.env.APP_URL?.trim().replace(/\/$/, "") ?? "";

  if (!jeton || !appUrl.startsWith("https://")) return false;

  await appelerTelegram("setWebhook", {
    url: `${appUrl}/api/telegram/webhook`,
    secret_token: secretWebhook(jeton),
    allowed_updates: ["message", "callback_query"],
  });

  return true;
}
