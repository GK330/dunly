import { dateEcheanceCourante, lireEcheancierStocke } from "@/lib/echeancier";
import { formaterMontant } from "@/lib/facture";
import { calculerReglement } from "@/lib/paiements";
import type { ModePaiement } from "@/lib/recu";
import { ErreurValidation } from "@/lib/validation";

// Règles d'enregistrement et de suppression d'un paiement. Aucun accès direct à la base :
// le stockage passe par un dépôt, remplacé par une version en mémoire dans les tests.

export type SaisiePaiement = {
  factureId: string;
  montant: number;
  payeLe: string;
  modePaiement: ModePaiement;
};

export type FacturePayable = {
  id: string;
  montant_ttc: number;
  statut: string;
  brouillon: boolean;
  // Paiement en plusieurs fois : l'échéance en cours suit les paiements
  echeance?: string | null;
  echeancier?: unknown;
};

export interface DepotPaiements {
  trouverFacture(factureId: string): Promise<FacturePayable | null>;
  montantsRegles(factureId: string): Promise<{ montant: number }[]>;
  ajouterPaiement(saisie: SaisiePaiement): Promise<void>;
  // Faux si le paiement n'existe pas pour cette facture
  supprimerPaiement(factureId: string, paiementId: string): Promise<boolean>;
  marquerFacturePayee(factureId: string, payeeLe: string): Promise<void>;
  rouvrirFacture(factureId: string): Promise<void>;
  annulerRelancesEnAttente(factureId: string): Promise<void>;
  // Nouvelle échéance en cours : le rappel d'échéance est réarmé pour cette date
  changerEcheance(factureId: string, echeance: string): Promise<void>;
}

export type DependancesPaiement = {
  depot: DepotPaiements;
  // Date du jour (AAAA-MM-JJ) et instant présent (ISO), fournis par l'appelant
  aujourdhui: string;
  maintenant: string;
  preparerRelance: (factureId: string) => void;
};

export class ErreurIntrouvable extends Error {
  constructor(public readonly element: string) {
    super(`${element} introuvable.`);
  }
}

export type ResultatPaiement = { soldee: boolean; reste: number };

// Facture payée en plusieurs fois : après un paiement (ou sa suppression), l'échéance en cours
// devient la première qui n'est pas entièrement réglée
async function suivreEcheancier(facture: FacturePayable, depot: DepotPaiements): Promise<void> {
  const tranches = lireEcheancierStocke(facture.echeancier);
  if (!tranches) return;

  const { regle } = calculerReglement(facture.montant_ttc, await depot.montantsRegles(facture.id));
  const echeance = dateEcheanceCourante(tranches, regle);

  if (echeance !== facture.echeance) await depot.changerEcheance(facture.id, echeance);
}

export async function enregistrerPaiement(
  saisie: SaisiePaiement,
  { depot, aujourdhui, maintenant, preparerRelance }: DependancesPaiement
): Promise<ResultatPaiement> {
  if (saisie.payeLe > aujourdhui) {
    throw new ErreurValidation("La date du paiement ne peut pas être dans le futur.");
  }

  const facture = await depot.trouverFacture(saisie.factureId);
  if (!facture) throw new ErreurIntrouvable("Facture");

  if (facture.brouillon) {
    throw new ErreurValidation("Validez d'abord la facture avant d'enregistrer un paiement.");
  }

  const reglement = calculerReglement(facture.montant_ttc, await depot.montantsRegles(facture.id));

  if (reglement.soldee || facture.statut === "payee") {
    throw new ErreurValidation("Cette facture est déjà entièrement réglée.");
  }
  if (saisie.montant > reglement.reste) {
    throw new ErreurValidation(
      `Le montant dépasse le reste à payer (${formaterMontant(reglement.reste)}).`
    );
  }

  await depot.ajouterPaiement(saisie);

  const soldee = saisie.montant === reglement.reste;
  if (soldee) await depot.marquerFacturePayee(facture.id, maintenant);
  else await suivreEcheancier(facture, depot);

  // Tout paiement annule les relances en attente d'envoi : leur texte ne tient pas compte
  // du versement. Si un reste est dû et en retard, une nouvelle relance est préparée.
  await depot.annulerRelancesEnAttente(facture.id);
  if (!soldee) preparerRelance(facture.id);

  return { soldee, reste: reglement.reste - saisie.montant };
}

// Paiement saisi par erreur : la facture redevient en attente, et sa relance revient si elle est en retard
export async function supprimerPaiement(
  cible: { factureId: string; paiementId: string },
  { depot, preparerRelance }: Pick<DependancesPaiement, "depot" | "preparerRelance">
): Promise<void> {
  const supprime = await depot.supprimerPaiement(cible.factureId, cible.paiementId);
  if (!supprime) throw new ErreurIntrouvable("Paiement");

  const facture = await depot.trouverFacture(cible.factureId);
  if (facture) await suivreEcheancier(facture, depot);

  await depot.rouvrirFacture(cible.factureId);
  preparerRelance(cible.factureId);
}
