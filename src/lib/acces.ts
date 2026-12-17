// Qui peut utiliser l'application. Trois réglages :
// - EMAILS_AUTORISES : l'équipe, avec tous les droits, adresses séparées par des virgules ;
// - CODE_INVITATION : le code à donner à une personne invitée pour qu'elle crée son compte ;
// - EMAILS_TESTEURS : des adresses invitées sans code (facultatif).
// Toute personne hors de l'équipe a son propre compte, vide, et ne peut ni envoyer d'e-mail
// depuis la boîte de l'entreprise ni la relever.
// Sans aucun réglage, tout compte est accepté : c'est le cas sur un poste de développement.

type Environnement = Record<string, string | undefined>;

function lireListe(valeur: string | undefined): string[] {
  return (valeur ?? "")
    .split(",")
    .map((adresse) => adresse.trim().toLowerCase())
    .filter(Boolean);
}

function normaliser(email: string | null | undefined): string {
  return (email ?? "").trim().toLowerCase();
}

// Comparaison sans arrêt au premier écart, pour ne pas laisser deviner le code lettre par lettre
function codesIdentiques(saisi: string, attendu: string): boolean {
  let ecart = saisi.length ^ attendu.length;
  for (let rang = 0; rang < attendu.length; rang++) {
    ecart |= (saisi.charCodeAt(rang) || 0) ^ attendu.charCodeAt(rang);
  }
  return ecart === 0;
}

export function estEquipe(email: string | null | undefined, env: Environnement = process.env): boolean {
  return normaliser(email) !== "" && lireListe(env.EMAILS_AUTORISES).includes(normaliser(email));
}

export function estTesteur(email: string | null | undefined, env: Environnement = process.env): boolean {
  if (normaliser(email) === "") return false;
  if (lireListe(env.EMAILS_TESTEURS).includes(normaliser(email))) return true;

  // Dès qu'une équipe est définie, tout autre compte est un compte de test
  return lireListe(env.EMAILS_AUTORISES).length > 0 && !estEquipe(email, env);
}

export function estAdresseAutorisee(
  email: string | null | undefined,
  env: Environnement = process.env
): boolean {
  const invitees = [...lireListe(env.EMAILS_AUTORISES), ...lireListe(env.EMAILS_TESTEURS)];

  return invitees.length === 0 || invitees.includes(normaliser(email) || "\u0000");
}

// Création d'un compte : l'adresse est déjà invitée, ou le code d'invitation est le bon
export function peutCreerUnCompte(
  email: string,
  code: string,
  env: Environnement = process.env
): boolean {
  const attendu = (env.CODE_INVITATION ?? "").trim();
  const listes = [...lireListe(env.EMAILS_AUTORISES), ...lireListe(env.EMAILS_TESTEURS)];

  if (attendu === "") return estAdresseAutorisee(email, env);
  if (listes.includes(normaliser(email))) return true;

  return codesIdentiques(code.trim(), attendu);
}

// Compte déjà créé : son adresse est invitée, ou il a été créé avec le code d'invitation
export function estCompteAutorise(
  compte: { email?: string | null; invite: boolean },
  env: Environnement = process.env
): boolean {
  return compte.invite || estAdresseAutorisee(compte.email, env);
}

export function aDesTesteurs(env: Environnement = process.env): boolean {
  return lireListe(env.EMAILS_TESTEURS).length > 0 || lireListe(env.EMAILS_AUTORISES).length > 0;
}

export const MESSAGE_ENVOI_TESTEUR =
  "Compte de test : l'envoi d'e-mails est désactivé. Le reste de l'application fonctionne normalement.";

export const MESSAGE_RELEVE_TESTEUR =
  "Compte de test : la relève des réponses est désactivée, elle lit la boîte e-mail de l'entreprise.";
