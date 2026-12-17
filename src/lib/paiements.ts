import type { ModePaiement } from "@/lib/recu";

// Paiements d'une facture : elle peut être réglée en plusieurs fois.
// Les calculs se font en centimes entiers, jamais avec des nombres à virgule.

export type Paiement = {
  id: string;
  facture_id: string;
  montant: number;
  // Date du paiement, AAAA-MM-JJ
  paye_le: string;
  mode_paiement: ModePaiement;
  recu_numero: string | null;
  recu_envoye_le: string | null;
  created_at: string;
};

export const COLONNES_PAIEMENT =
  "id, facture_id, montant, paye_le, mode_paiement, recu_numero, recu_envoye_le, created_at";

function enCentimes(montant: number | string | null): number {
  return montant === null ? 0 : Math.round(Number(montant) * 100);
}

export type Reglement = {
  // Total déjà réglé et reste à payer, dans la monnaie des factures
  regle: number;
  reste: number;
  soldee: boolean;
};

export function calculerReglement(
  montantFacture: number | string | null,
  paiements: Pick<Paiement, "montant">[]
): Reglement {
  const total = enCentimes(montantFacture);
  const regle = paiements.reduce((somme, paiement) => somme + enCentimes(paiement.montant), 0);
  const reste = Math.max(0, total - regle);

  return { regle: regle / 100, reste: reste / 100, soldee: total > 0 && reste === 0 };
}

// Le franc CFA est arrimé à l'euro par une parité fixe : la conversion est exacte
export const FCFA_PAR_EURO = 655.957;

const FORMAT_EUROS = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });

export function enEuros(montantFcfa: number): number {
  return Math.round((montantFcfa / FCFA_PAR_EURO) * 100) / 100;
}

export function formaterEuros(montantFcfa: number | null): string {
  return montantFcfa === null ? "—" : FORMAT_EUROS.format(enEuros(montantFcfa));
}
