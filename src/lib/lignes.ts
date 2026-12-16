import { LIMITES } from "@/lib/facture";
import { analyserMontant, ErreurValidation } from "@/lib/validation";

// Lignes d'une facture ou d'un devis créé dans l'application : logique sans dépendance au serveur.
// Les montants sont en francs CFA ; les totaux se calculent en centimes entiers.

export type Ligne = {
  designation: string;
  quantite: number;
  prix_unitaire: number;
};

export const LIGNES_MAX = 30;
const DESIGNATION_MAX = 200;
const QUANTITE_MAX = 100_000;

function enCentimes(montant: number): number {
  return Math.round(montant * 100);
}

// Total d'une ligne, arrondi au franc : le franc CFA n'a pas de centimes
export function totalLigne(ligne: Pick<Ligne, "quantite" | "prix_unitaire">): number {
  return Math.round((enCentimes(ligne.quantite) * enCentimes(ligne.prix_unitaire)) / 10_000);
}

export function totalLignes(lignes: Pick<Ligne, "quantite" | "prix_unitaire">[]): number {
  return lignes.reduce((somme, ligne) => somme + totalLigne(ligne), 0);
}

// Valide les lignes reçues du formulaire : le front n'est jamais une source de confiance
export function lireLignes(valeur: unknown): Ligne[] {
  if (!Array.isArray(valeur) || valeur.length === 0) {
    throw new ErreurValidation("Ajoutez au moins une ligne.");
  }
  if (valeur.length > LIGNES_MAX) {
    throw new ErreurValidation(`Un document ne peut pas dépasser ${LIGNES_MAX} lignes.`);
  }

  const lignes = valeur.map((brute, rang) => {
    const ligne = (typeof brute === "object" && brute !== null ? brute : {}) as Record<string, unknown>;
    const designation = typeof ligne.designation === "string" ? ligne.designation.trim() : "";
    const quantite = analyserMontant(ligne.quantite);
    const prix_unitaire = analyserMontant(ligne.prix_unitaire);

    if (!designation || designation.length > DESIGNATION_MAX) {
      throw new ErreurValidation(
        `Ligne ${rang + 1} : la désignation est obligatoire (${DESIGNATION_MAX} caractères maximum).`
      );
    }
    if (quantite === null || quantite <= 0 || quantite > QUANTITE_MAX) {
      throw new ErreurValidation(`Ligne ${rang + 1} : la quantité doit être un nombre positif.`);
    }
    if (prix_unitaire === null || prix_unitaire < 0 || prix_unitaire > LIMITES.montantMax) {
      throw new ErreurValidation(`Ligne ${rang + 1} : le prix unitaire n'est pas valide.`);
    }

    return { designation, quantite, prix_unitaire };
  });

  const total = totalLignes(lignes);
  if (total <= 0 || total > LIMITES.montantMax) {
    throw new ErreurValidation("Le total du document doit être positif.");
  }

  return lignes;
}

// Lignes relues depuis la base (jsonb) : tolérant, jamais d'erreur à l'affichage
export function lignesDepuisBase(valeur: unknown): Ligne[] {
  if (!Array.isArray(valeur)) return [];

  return valeur
    .map((brute) => brute as Partial<Ligne>)
    .filter((ligne) => typeof ligne?.designation === "string")
    .map((ligne) => ({
      designation: ligne.designation!,
      quantite: Number(ligne.quantite) || 0,
      prix_unitaire: Number(ligne.prix_unitaire) || 0,
    }));
}

export const PREFIXES_DOCUMENT = { facture: "FAC", devis: "DEV" } as const;
export type TypeDocument = keyof typeof PREFIXES_DOCUMENT;

export function prefixeNumero(type: TypeDocument, annee: number): string {
  return `${PREFIXES_DOCUMENT[type]}-${annee}-`;
}

// Numéro qui suit le plus grand numéro de l'année parmi ceux déjà utilisés : FAC-2026-003
export function numeroSuivant(type: TypeDocument, annee: number, numerosExistants: string[]): string {
  const prefixe = prefixeNumero(type, annee);

  const dernier = numerosExistants.reduce((maximum, numero) => {
    if (!numero.startsWith(prefixe)) return maximum;
    const rang = Number(numero.slice(prefixe.length));
    return Number.isInteger(rang) && rang > maximum ? rang : maximum;
  }, 0);

  return `${prefixe}${String(dernier + 1).padStart(3, "0")}`;
}
