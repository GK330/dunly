import { formaterDate, formaterMontant } from "@/lib/facture";
import { analyserMontant, ErreurValidation, estDateISO } from "@/lib/validation";

// Échéancier : une facture payée en plusieurs fois, chaque échéance avec sa date et son montant.
// Les paiements couvrent les échéances dans l'ordre. L'« échéance en cours » est la première
// qui n'est pas entièrement couverte : c'est elle qui fait foi pour le statut, le rappel et les relances.
// Calculs en centimes entiers, comme les paiements.

export type Tranche = { date: string; montant: number };

export const ECHEANCES_MIN = 2;
export const ECHEANCES_MAX = 12;

function enCentimes(montant: number | string | null): number {
  return montant === null ? 0 : Math.round(Number(montant) * 100);
}

// Lit l'échéancier stocké en base (jsonb) : null s'il est absent ou illisible
export function lireEcheancierStocke(brut: unknown): Tranche[] | null {
  if (!Array.isArray(brut) || brut.length < ECHEANCES_MIN) return null;

  const tranches = brut.map((tranche) => ({
    date: (tranche as Tranche)?.date,
    montant: Number((tranche as Tranche)?.montant),
  }));

  return tranches.every((t) => estDateISO(t.date) && Number.isFinite(t.montant) && t.montant > 0)
    ? tranches
    : null;
}

// Valide l'échéancier saisi. Rend null si la facture se paie en une fois (champ absent ou vide).
export function lireEcheancierSaisi(brut: unknown, montantTtc: number, emiseLe: string): Tranche[] | null {
  if (brut === undefined || brut === null) return null;
  if (!Array.isArray(brut)) throw new ErreurValidation("L'échéancier est illisible.");
  if (brut.length === 0) return null;

  if (brut.length < ECHEANCES_MIN || brut.length > ECHEANCES_MAX) {
    throw new ErreurValidation(
      `Un paiement en plusieurs fois compte de ${ECHEANCES_MIN} à ${ECHEANCES_MAX} échéances.`
    );
  }

  const tranches: Tranche[] = brut.map((element, rang) => {
    const tranche = (element ?? {}) as { date?: unknown; montant?: unknown };
    const numero = rang + 1;

    if (!estDateISO(tranche.date)) {
      throw new ErreurValidation(`La date de l'échéance ${numero} est obligatoire et doit être valide.`);
    }

    const montant = analyserMontant(tranche.montant);
    if (montant === null || montant <= 0) {
      throw new ErreurValidation(`Le montant de l'échéance ${numero} doit être un nombre positif.`);
    }

    return { date: tranche.date, montant };
  });

  if (tranches[0].date < emiseLe) {
    throw new ErreurValidation("La première échéance ne peut pas précéder la date d'émission.");
  }

  for (let rang = 1; rang < tranches.length; rang++) {
    if (tranches[rang].date <= tranches[rang - 1].date) {
      throw new ErreurValidation("Les dates des échéances doivent se suivre, sans doublon.");
    }
  }

  const total = tranches.reduce((somme, tranche) => somme + enCentimes(tranche.montant), 0);
  if (total !== enCentimes(montantTtc)) {
    throw new ErreurValidation(
      "La somme des échéances doit être égale au montant TTC de la facture."
    );
  }

  return tranches;
}

// Parts égales en francs entiers : le reste de la division va à la dernière échéance
export function repartirEnPartsEgales(montantTtc: number, nombre: number): number[] {
  const total = enCentimes(montantTtc);
  const unite = total % 100 === 0 ? 100 : 1;
  const part = Math.floor(total / unite / nombre) * unite;

  return Array.from({ length: nombre }, (_, rang) =>
    (rang === nombre - 1 ? total - part * (nombre - 1) : part) / 100
  );
}

export type EtatTranche = Tranche & {
  rang: number;
  // Part de cette échéance déjà couverte par les paiements
  couvert: number;
  statut: "payee" | "en_cours" | "a_venir";
};

// Répartit le total réglé sur les échéances, dans l'ordre
export function etatEcheancier(tranches: Tranche[], regle: number): EtatTranche[] {
  let disponible = enCentimes(regle);
  let enCoursTrouvee = false;

  return tranches.map((tranche, index) => {
    const montant = enCentimes(tranche.montant);
    const couvert = Math.min(montant, Math.max(0, disponible));
    disponible -= couvert;

    let statut: EtatTranche["statut"] = "payee";
    if (couvert < montant) {
      statut = enCoursTrouvee ? "a_venir" : "en_cours";
      enCoursTrouvee = true;
    }

    return { ...tranche, rang: index + 1, couvert: couvert / 100, statut };
  });
}

// Échéance en cours : la première qui n'est pas entièrement couverte (null : tout est réglé)
export function echeanceEnCours(tranches: Tranche[], regle: number): EtatTranche | null {
  return etatEcheancier(tranches, regle).find((tranche) => tranche.statut === "en_cours") ?? null;
}

// Date d'échéance qui fait foi pour la facture : celle de l'échéance en cours,
// ou la dernière si tout est réglé
export function dateEcheanceCourante(tranches: Tranche[], regle: number): string {
  return echeanceEnCours(tranches, regle)?.date ?? tranches[tranches.length - 1].date;
}

// Montant exigible à une date : somme des échéances arrivées à cette date, moins ce qui est réglé
export function montantExigible(tranches: Tranche[], regle: number, date: string): number {
  const du = tranches
    .filter((tranche) => tranche.date <= date)
    .reduce((somme, tranche) => somme + enCentimes(tranche.montant), 0);

  return Math.max(0, du - enCentimes(regle)) / 100;
}

// Échéances formatées pour un e-mail ou un message (null : facture payée en une fois)
export function echeancesAffichees(brut: unknown): { date: string; montant: string }[] | null {
  return (
    lireEcheancierStocke(brut)?.map((tranche) => ({
      date: formaterDate(tranche.date),
      montant: formaterMontant(tranche.montant),
    })) ?? null
  );
}
