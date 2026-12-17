import { FCFA_PAR_EURO } from "@/lib/paiements";

// Dépenses de l'entreprise et versements personnels : logique sans dépendance au serveur.

export const CATEGORIES_DEPENSE = {
  prestataire: "Prestataire, sous-traitant",
  site: "Site, nom de domaine, logiciels",
  materiel: "Matériel",
  publicite: "Publicité, communication",
  deplacement: "Déplacements",
  frais: "Frais bancaires et administratifs",
  autre: "Autre dépense",
  // Ce que le dirigeant se verse : ce n'est pas une dépense de l'entreprise
  versement: "Versement personnel",
} as const;

export type CategorieDepense = keyof typeof CATEGORIES_DEPENSE;

export function estCategorieDepense(valeur: unknown): valeur is CategorieDepense {
  return typeof valeur === "string" && Object.hasOwn(CATEGORIES_DEPENSE, valeur);
}

export type Depense = {
  id: string;
  libelle: string;
  categorie: CategorieDepense;
  // En francs CFA
  montant: number;
  // AAAA-MM-JJ
  payee_le: string;
  created_at: string;
};

export const COLONNES_DEPENSE = "id, libelle, categorie, montant, payee_le, created_at";

export const DEVISES_SAISIE = { fcfa: "FCFA", eur: "€" } as const;
export type DeviseSaisie = keyof typeof DEVISES_SAISIE;

export function estDeviseSaisie(valeur: unknown): valeur is DeviseSaisie {
  return valeur === "fcfa" || valeur === "eur";
}

// Une dépense payée en euros est enregistrée en francs CFA, à la parité fixe, sans centimes
export function enFcfa(montant: number, devise: DeviseSaisie): number {
  return devise === "eur" ? Math.round(montant * FCFA_PAR_EURO) : montant;
}
