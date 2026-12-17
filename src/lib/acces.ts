// Qui peut utiliser l'application. Deux listes d'adresses, séparées par des virgules :
// - EMAILS_AUTORISES : l'équipe, avec tous les droits ;
// - EMAILS_TESTEURS : les bêta-testeurs invités. Ils ont leur propre compte, vide,
//   et ne peuvent ni envoyer d'e-mail depuis la boîte de l'entreprise ni la relever.
// Sans aucune des deux listes, tout compte connecté est accepté.

type Environnement = Record<string, string | undefined>;

function lireListe(valeur: string | undefined): string[] {
  return (valeur ?? "")
    .split(",")
    .map((adresse) => adresse.trim().toLowerCase())
    .filter(Boolean);
}

export function estTesteur(email: string | null | undefined, env: Environnement = process.env): boolean {
  return Boolean(email) && lireListe(env.EMAILS_TESTEURS).includes(email!.trim().toLowerCase());
}

export function estAdresseAutorisee(
  email: string | null | undefined,
  env: Environnement = process.env
): boolean {
  const invitees = [...lireListe(env.EMAILS_AUTORISES), ...lireListe(env.EMAILS_TESTEURS)];

  return invitees.length === 0 || (Boolean(email) && invitees.includes(email!.trim().toLowerCase()));
}

export function aDesTesteurs(env: Environnement = process.env): boolean {
  return lireListe(env.EMAILS_TESTEURS).length > 0;
}

export const MESSAGE_ENVOI_TESTEUR =
  "Compte de test : l'envoi d'e-mails est désactivé. Le reste de l'application fonctionne normalement.";

export const MESSAGE_RELEVE_TESTEUR =
  "Compte de test : la relève des réponses est désactivée, elle lit la boîte e-mail de l'entreprise.";
