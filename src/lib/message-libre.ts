import { formuleAppel, paragraphesHtml } from "@/lib/html";
import { ErreurValidation, texteObligatoire } from "@/lib/validation";

// Message libre à un client (suivi, envoi de documents, proposition de services) :
// l'utilisateur écrit lui-même l'objet et le texte. Logique sans dépendance au serveur.

export const SUJET_MAX = 150;
export const TEXTE_MAX = 5000;
export const NOMBRE_MAX_FICHIERS = 5;
// Les fichiers ajoutés depuis l'ordinateur traversent le serveur : au-delà, la requête est refusée
export const TAILLE_MAX_FICHIERS = 8 * 1024 * 1024;

// Texte proposé à l'ouverture : la formule d'appel et la signature, tout reste modifiable
export function texteParDefaut(client: string, signature: string): string {
  return `${formuleAppel(client)}\n\n\n\n${signature.trim() || "Cordialement"}`;
}

export function lireMessageLibre(sujet: unknown, texte: unknown): { sujet: string; texte: string } {
  const sujetLu = texteObligatoire(sujet, "L'objet", SUJET_MAX);

  if (/[\r\n]/.test(sujetLu)) {
    throw new ErreurValidation("L'objet doit tenir sur une seule ligne.");
  }

  return { sujet: sujetLu, texte: texteObligatoire(texte, "Le message", TEXTE_MAX) };
}

// Le texte est envoyé tel qu'il a été écrit : une ligne vide sépare deux paragraphes
export function composerMessageLibre(texte: string): string {
  return paragraphesHtml(texte.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim());
}

export const CONSIGNE_MAX = 1000;

// Nombres d'un texte, sans leurs séparateurs : « 150 000 FCFA le 31/10/2026 » → 150000, 31, 10, 2026
function nombres(texte: string): string[] {
  return (texte.match(/\d(?:[\d\s  .]*\d)?/g) ?? []).map((nombre) => nombre.replace(/\D/g, ""));
}

// Garde-fou de l'assistant : les nombres d'au moins trois chiffres que l'IA a écrits
// sans qu'ils figurent dans les données fournies (montants, numéros, années inventés)
export function nombresInconnus(texteIA: string, sources: string): string[] {
  const connus = new Set(nombres(sources));

  return [...new Set(nombres(texteIA))].filter((nombre) => nombre.length >= 3 && !connus.has(nombre));
}

// L'assistant ne doit écrire que le corps : une formule d'appel au début ou une formule de
// politesse à la fin, reprises d'un brouillon, feraient doublon avec celles du message
export function nettoyerCorps(corps: string): string {
  return corps
    .trim()
    .replace(/^(bonjour|bonsoir|bjr|madame|monsieur|cher|chère)\b[^\n,.!?]{0,40}(,|\n|$)\s*/i, "")
    .replace(/\n+\s*(bien )?(cordialement|sincèrement|salutations|bien à vous)\b[\s\S]*$/i, "")
    .trim()
    .replace(/^\p{Ll}/u, (lettre) => lettre.toUpperCase());
}

// L'objet commence par le nom de l'entreprise, écrit comme dans les paramètres
export function sujetAuNomDe(entreprise: string, sujet: string): string {
  const nom = entreprise.trim();
  const propre = sujet.replace(/\s+/g, " ").trim();
  if (!nom) return propre;

  const sansNom = propre.toLowerCase().startsWith(nom.toLowerCase())
    ? propre.slice(nom.length).replace(/^\s*[-–—:]\s*/, "")
    : propre;

  return sansNom ? `${nom} - ${sansNom.charAt(0).toLowerCase()}${sansNom.slice(1)}` : nom;
}

// Brouillon de l'assistant mis en forme : formule d'appel, corps rédigé par l'IA, signature
export function assemblerBrouillon(client: string, corps: string, signature: string): string {
  return `${formuleAppel(client)}\n\n${nettoyerCorps(corps)}\n\n${signature.trim() || "Cordialement"}`;
}

// Nom de fichier sans caractère gênant pour une messagerie
export function nomFichierSur(nom: string): string {
  const propre = nom.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").trim();
  return (propre || "document").slice(0, 120);
}
