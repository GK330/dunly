import { joursEntre, statutAffiche, type Facture } from "@/lib/facture";
import type { Paiement } from "@/lib/paiements";

// Bilan d'un client : ce qu'il doit, ce qu'il a payé, et en combien de temps il paie.
// Calculs en centimes entiers, sans IA.

export type BilanClient = {
  nombreFactures: number;
  totalFacture: number;
  totalPaye: number;
  resteDu: number;
  // Part du reste dû dont l'échéance est dépassée
  dontEnRetard: number;
  nombreEnRetard: number;
  // Jours entre l'émission d'une facture et son solde, en moyenne (null : aucune facture soldée)
  delaiMoyenPaiement: number | null;
};

type FacturePourBilan = Pick<
  Facture,
  "id" | "montant_ttc" | "statut" | "brouillon" | "emise_le" | "echeance" | "payee_le"
>;

function enCentimes(montant: number | string | null): number {
  return montant === null ? 0 : Math.round(Number(montant) * 100);
}

export function bilanClient(
  factures: FacturePourBilan[],
  paiements: Pick<Paiement, "facture_id" | "montant">[],
  aujourdhui: string
): BilanClient {
  const regleParFacture = new Map<string, number>();
  for (const paiement of paiements) {
    regleParFacture.set(
      paiement.facture_id,
      (regleParFacture.get(paiement.facture_id) ?? 0) + enCentimes(paiement.montant)
    );
  }

  let totalFacture = 0;
  let totalPaye = 0;
  let resteDu = 0;
  let dontEnRetard = 0;
  let nombreFactures = 0;
  let nombreEnRetard = 0;
  const delais: number[] = [];

  for (const facture of factures) {
    // Une facture encore à vérifier n'est pas due
    if (facture.brouillon) continue;

    const montant = enCentimes(facture.montant_ttc);
    const regle = Math.min(montant, regleParFacture.get(facture.id) ?? 0);
    const reste = facture.statut === "payee" ? 0 : montant - regle;

    nombreFactures++;
    totalFacture += montant;
    totalPaye += montant - reste;
    resteDu += reste;

    if (statutAffiche(facture, aujourdhui) === "en_retard") {
      dontEnRetard += reste;
      nombreEnRetard++;
    }

    if (facture.statut === "payee" && facture.payee_le && facture.emise_le) {
      delais.push(Math.max(0, joursEntre(facture.emise_le, facture.payee_le.slice(0, 10))));
    }
  }

  return {
    nombreFactures,
    totalFacture: totalFacture / 100,
    totalPaye: totalPaye / 100,
    resteDu: resteDu / 100,
    dontEnRetard: dontEnRetard / 100,
    nombreEnRetard,
    delaiMoyenPaiement:
      delais.length === 0 ? null : Math.round(delais.reduce((somme, jours) => somme + jours, 0) / delais.length),
  };
}
