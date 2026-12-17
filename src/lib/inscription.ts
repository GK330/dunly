import { ErreurValidation, estEmail } from "@/lib/validation";

// Création d'un compte : logique sans dépendance au serveur.

export const LONGUEUR_MIN_MOT_DE_PASSE = 8;
const LONGUEUR_MAX_MOT_DE_PASSE = 72;

export type SaisieInscription = {
  entreprise: string;
  email: string;
  motDePasse: string;
  coordonnees: string;
};

function texte(valeur: unknown): string {
  return typeof valeur === "string" ? valeur.trim() : "";
}

export function verifierMotDePasse(valeur: unknown): string {
  // Les espaces font partie du mot de passe : il n'est pas rogné
  const motDePasse = typeof valeur === "string" ? valeur : "";

  if (motDePasse.length < LONGUEUR_MIN_MOT_DE_PASSE) {
    throw new ErreurValidation(
      `Le mot de passe doit contenir au moins ${LONGUEUR_MIN_MOT_DE_PASSE} caractères.`
    );
  }
  if (motDePasse.length > LONGUEUR_MAX_MOT_DE_PASSE) {
    throw new ErreurValidation(`Le mot de passe ne doit pas dépasser ${LONGUEUR_MAX_MOT_DE_PASSE} caractères.`);
  }

  return motDePasse;
}

export function lireInscription(champs: {
  entreprise: unknown;
  email: unknown;
  motDePasse: unknown;
  coordonnees: unknown;
}): SaisieInscription {
  const entreprise = texte(champs.entreprise);
  if (!entreprise) throw new ErreurValidation("Indiquez le nom de votre entreprise.");
  if (entreprise.length > 100) throw new ErreurValidation("Le nom de l'entreprise ne doit pas dépasser 100 caractères.");

  const email = texte(champs.email).toLowerCase();
  if (!estEmail(email)) throw new ErreurValidation("Saisissez l'adresse e-mail de votre entreprise.");

  const coordonnees = texte(champs.coordonnees);
  if (!coordonnees) {
    throw new ErreurValidation("Indiquez les coordonnées de votre entreprise : elles figurent sur vos factures.");
  }
  if (coordonnees.length > 500) throw new ErreurValidation("Les coordonnées ne doivent pas dépasser 500 caractères.");

  return { entreprise, email, motDePasse: verifierMotDePasse(champs.motDePasse), coordonnees };
}
