import "server-only";
import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import nodemailer from "nodemailer";
import { FORMAT_UUID } from "@/lib/validation";

// Envoi et lecture des e-mails par la boîte Gmail de l'entreprise, avec un
// « mot de passe d'application » Google (variables GMAIL_ADRESSE et GMAIL_MOT_DE_PASSE).
// Envoi : SMTP. Lecture des réponses des clients : IMAP.

export class ErreurMessagerie extends Error {}

type Compte = { adresse: string; motDePasse: string };

function lireCompte(): Compte {
  const adresse = process.env.GMAIL_ADRESSE?.trim();
  // Google affiche le mot de passe d'application par groupes de quatre lettres : les espaces sont retirées
  const motDePasse = process.env.GMAIL_MOT_DE_PASSE?.replace(/\s/g, "");

  if (!adresse || !motDePasse) {
    throw new ErreurMessagerie(
      "La boîte Gmail n'est pas configurée : GMAIL_ADRESSE et GMAIL_MOT_DE_PASSE doivent être définies."
    );
  }

  return { adresse, motDePasse };
}

// Adresse de la boîte, pour l'afficher dans les paramètres (null : non configurée)
export function adresseExpediteur(): string | null {
  return process.env.GMAIL_ADRESSE?.trim() || null;
}

// Chaque relance part avec sa propre adresse de réponse : nom+relance-<id>@gmail.com.
// Gmail remet ces messages dans la même boîte : la réponse du client se rattache ainsi à sa relance.
export function adresseReponse(relanceId: string): string {
  const { adresse } = lireCompte();
  const [nom, domaine] = adresse.split("@");
  return `${nom}+relance-${relanceId}@${domaine}`;
}

// Retrouve l'identifiant de la relance dans les adresses de destination d'un message reçu
export function relanceDepuisDestinataires(adresses: string[]): string | null {
  for (const adresse of adresses) {
    const correspondance = /\+relance-([0-9a-f-]{36})@/i.exec(adresse);
    if (correspondance && FORMAT_UUID.test(correspondance[1])) {
      return correspondance[1].toLowerCase();
    }
  }
  return null;
}

// cid : image affichée dans le corps du message (src="cid:…") au lieu d'être proposée en pièce jointe
export type PieceJointe = { nom: string; type: string; contenu: Buffer; cid?: string };

export type MessageAEnvoyer = {
  destinataire: string;
  sujet: string;
  html: string;
  repondreA?: string;
  piecesJointes?: PieceJointe[];
};

// Version texte du message : un e-mail qui n'a que du HTML est plus souvent classé en indésirable
export function versionTexte(html: string): string {
  return html
    .replace(/<(style|head|title)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|tr|h[1-6]|li|table)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Le message part de la boîte Gmail et reste dans ses « Messages envoyés »
export async function envoyerMessage(message: MessageAEnvoyer): Promise<void> {
  const compte = lireCompte();
  const nom = process.env.EMAIL_NOM_EXPEDITEUR?.trim();

  const transport = nodemailer.createTransport({
    host: "smtp.gmail.com",
    // Port 587 (STARTTLS) : le 465 est bloqué par certains antivirus qui filtrent le courrier
    port: 587,
    secure: false,
    requireTLS: true,
    auth: { user: compte.adresse, pass: compte.motDePasse },
    connectionTimeout: 15000,
    socketTimeout: 30000,
  });

  try {
    await transport.sendMail({
      from: nom ? { name: nom, address: compte.adresse } : compte.adresse,
      to: message.destinataire,
      replyTo: message.repondreA,
      subject: message.sujet,
      html: message.html,
      text: versionTexte(message.html),
      attachments: message.piecesJointes?.map((piece) => ({
        filename: piece.nom,
        contentType: piece.type,
        content: piece.contenu,
        ...(piece.cid ? { cid: piece.cid, contentDisposition: "inline" as const } : {}),
      })),
    });
  } catch (erreur) {
    console.error("Envoi refusé par Gmail :", erreur);
    const identifiants = (erreur as { code?: string } | null)?.code === "EAUTH";
    throw new ErreurMessagerie(
      identifiants
        ? "Gmail a refusé la connexion : vérifiez l'adresse et le mot de passe d'application."
        : "Gmail n'a pas accepté l'envoi de l'e-mail."
    );
  } finally {
    transport.close();
  }
}

export type ReponseRecue = {
  identifiant: string;
  // null : e-mail d'un client connu qui ne répond pas à une relance
  relanceId: string | null;
  expediteur: string;
  sujet: string | null;
  texte: string;
  recuLe: string;
};

// Identifiant d'un message tel que l'enregistre la relève
export function identifiantMessage(messageId: string | undefined, adresse: string, uid: number): string {
  return messageId?.trim() || `${adresse}:${uid}`;
}

// Comparaison des identifiants sans les chevrons ni la casse
export function cleIdentifiant(identifiant: string): string {
  return identifiant.trim().replace(/^<|>$/g, "").toLowerCase();
}

export type FiltreReleve = {
  // Adresses des clients connus, en minuscules : leurs e-mails sont lus même hors relance
  expediteurs: Set<string>;
  // Identifiants des messages déjà enregistrés : ils ne sont pas relus
  dejaEnregistres: Set<string>;
};

// E-mails des clients arrivés dans la boîte de réception depuis une date : réponses aux relances
// (adresse nom+relance-<id>@…) et tout message venant de l'adresse d'un client connu (ADR-0016).
export async function listerReponsesRecues(depuis: Date, filtre: FiltreReleve): Promise<ReponseRecue[]> {
  const compte = lireCompte();

  const client = new ImapFlow({
    host: "imap.gmail.com",
    port: 993,
    secure: true,
    auth: { user: compte.adresse, pass: compte.motDePasse },
    logger: false,
  });

  try {
    await client.connect();
  } catch (erreur) {
    console.error("Connexion IMAP à Gmail impossible :", erreur);
    throw new ErreurMessagerie(
      "Gmail a refusé la lecture de la boîte : vérifiez le mot de passe d'application et que l'accès IMAP est activé."
    );
  }

  const reponses: ReponseRecue[] = [];

  try {
    const verrou = await client.getMailboxLock("INBOX");

    try {
      const numeros = await client.search({ since: depuis }, { uid: true });
      if (!numeros || numeros.length === 0) return reponses;

      const dejaEnregistres = new Set([...filtre.dejaEnregistres].map(cleIdentifiant));

      // 1. En-têtes seulement : réponses à une relance et e-mails des clients connus, pas encore enregistrés
      const retenus: { uid: number; relanceId: string | null }[] = [];
      for await (const message of client.fetch(numeros, { envelope: true }, { uid: true })) {
        const destinataires = [...(message.envelope?.to ?? []), ...(message.envelope?.cc ?? [])]
          .map((destinataire) => destinataire.address ?? "")
          .filter(Boolean);
        const relanceId = relanceDepuisDestinataires(destinataires);
        const expediteur = message.envelope?.from?.[0]?.address?.toLowerCase();

        // Un message qu'on s'est envoyé à soi-même (envoi d'essai) n'est pas une réponse
        if (!expediteur || expediteur === compte.adresse.toLowerCase()) continue;
        if (!relanceId && !filtre.expediteurs.has(expediteur)) continue;

        const identifiant = identifiantMessage(message.envelope?.messageId, compte.adresse, message.uid);
        if (dejaEnregistres.has(cleIdentifiant(identifiant))) continue;

        retenus.push({ uid: message.uid, relanceId });
      }

      // 2. Contenu complet des réponses retenues, en texte brut : c'est ce texte que l'IA classera
      for (const { uid, relanceId } of retenus) {
        const message = await client.fetchOne(String(uid), { source: true, envelope: true }, { uid: true });
        if (!message || !message.source) continue;

        const contenu = await simpleParser(message.source);

        reponses.push({
          identifiant: identifiantMessage(contenu.messageId, compte.adresse, uid),
          relanceId,
          expediteur: contenu.from?.value[0]?.address ?? "",
          sujet: contenu.subject ?? null,
          texte: contenu.text ?? "",
          recuLe: (contenu.date ?? new Date()).toISOString(),
        });
      }
    } finally {
      verrou.release();
    }
  } finally {
    await client.logout().catch(() => {});
  }

  return reponses;
}
