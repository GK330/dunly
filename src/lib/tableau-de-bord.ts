import type { CategorieDepense, Depense } from "@/lib/depenses";
import { lireEcheancierStocke, montantExigible } from "@/lib/echeancier";
import { ajouterJours, statutAffiche, type Facture } from "@/lib/facture";
import type { Paiement } from "@/lib/paiements";

// Tous les calculs se font en centimes, en TypeScript : jamais par l'IA,
// et jamais avec des nombres à virgule qui accumuleraient des erreurs d'arrondi

export type Indicateurs = {
  encaisseCeMois: number;
  // Dépenses de l'entreprise du mois, hors versements personnels
  depensesCeMois: number;
  aMettreDeCote: number;
  // Ce qui reste du mois une fois les dépenses payées et la réserve mise de côté
  tuPeuxTeVerser: number;
  dejaVerse: number;
  resteATeVerser: number;
  enAttente: number;
  enRetard: number;
  nombrePaiementsCeMois: number;
  nombreDepensesCeMois: number;
  nombreEnAttente: number;
  nombreEnRetard: number;
};

type FacturePourCalcul = Pick<Facture, "id" | "montant_ttc" | "statut" | "brouillon" | "echeance"> & {
  echeancier?: unknown;
};
type PaiementPourCalcul = Pick<Paiement, "facture_id" | "montant" | "paye_le">;
type DepensePourCalcul = Pick<Depense, "categorie" | "montant" | "payee_le">;

function enCentimes(montant: number | string | null): number {
  return montant === null ? 0 : Math.round(Number(montant) * 100);
}

// Encaissé : les paiements reçus dans le mois, acomptes compris.
// À te verser : encaissé − dépenses de l'entreprise − part mise de côté (calculée sur l'encaissé).
// En attente et en retard : ce qui reste dû sur chaque facture non soldée. Pour une facture
// payée en plusieurs fois, seules les échéances passées comptent en retard, le reste en attente.
export function calculerIndicateurs(
  factures: FacturePourCalcul[],
  paiements: PaiementPourCalcul[],
  depenses: DepensePourCalcul[],
  tauxCotisations: number,
  aujourdhui: string
): Indicateurs {
  const moisCourant = aujourdhui.slice(0, 7);

  let encaisse = 0;
  let nombrePaiementsCeMois = 0;
  const regleParFacture = new Map<string, number>();

  for (const paiement of paiements) {
    const montant = enCentimes(paiement.montant);
    regleParFacture.set(paiement.facture_id, (regleParFacture.get(paiement.facture_id) ?? 0) + montant);

    if (paiement.paye_le.slice(0, 7) === moisCourant) {
      encaisse += montant;
      nombrePaiementsCeMois++;
    }
  }

  let depense = 0;
  let verse = 0;
  let nombreDepensesCeMois = 0;

  for (const ligne of depenses) {
    if (ligne.payee_le.slice(0, 7) !== moisCourant) continue;

    if (ligne.categorie === "versement") {
      verse += enCentimes(ligne.montant);
    } else {
      depense += enCentimes(ligne.montant);
      nombreDepensesCeMois++;
    }
  }

  let enAttente = 0;
  let enRetard = 0;
  let nombreEnAttente = 0;
  let nombreEnRetard = 0;

  for (const facture of factures) {
    const statut = statutAffiche(facture, aujourdhui);
    const reste = Math.max(0, enCentimes(facture.montant_ttc) - (regleParFacture.get(facture.id) ?? 0));

    // Une facture entièrement réglée n'attend plus rien, même si son statut n'a pas suivi
    if (reste === 0) continue;

    const tranches = lireEcheancierStocke(facture.echeancier);

    if (statut === "en_retard" && tranches) {
      const regle = (regleParFacture.get(facture.id) ?? 0) / 100;
      const echu = Math.min(reste, enCentimes(montantExigible(tranches, regle, ajouterJours(aujourdhui, -1))));
      enRetard += echu;
      nombreEnRetard++;
      if (reste > echu) {
        enAttente += reste - echu;
        nombreEnAttente++;
      }
    } else if (statut === "en_retard") {
      enRetard += reste;
      nombreEnRetard++;
    } else if (statut === "en_attente") {
      enAttente += reste;
      nombreEnAttente++;
    }
  }

  // La part de l'entreprise est calculée paiement par paiement : le total du ticket
  // est exactement la somme des lignes affichées
  const aMettreDeCote = repartitionParPaiement(paiements, tauxCotisations, aujourdhui).reduce(
    (total, ligne) => total + Math.round(ligne.pourEntreprise * 100),
    0
  );
  // Un mois où les dépenses dépassent les encaissements ne laisse rien à se verser
  const disponible = Math.max(0, encaisse - depense - aMettreDeCote);

  return {
    encaisseCeMois: encaisse / 100,
    depensesCeMois: depense / 100,
    aMettreDeCote: aMettreDeCote / 100,
    tuPeuxTeVerser: disponible / 100,
    dejaVerse: verse / 100,
    resteATeVerser: Math.max(0, disponible - verse) / 100,
    enAttente: enAttente / 100,
    enRetard: enRetard / 100,
    nombrePaiementsCeMois,
    nombreDepensesCeMois,
    nombreEnAttente,
    nombreEnRetard,
  };
}

export type PartPaiement = {
  facture_id: string;
  paye_le: string;
  montant: number;
  // Part mise de côté pour l'entreprise, au taux réglé dans les paramètres
  pourEntreprise: number;
  // Ce qui revient à l'indépendant sur ce paiement, avant les dépenses du mois
  pourToi: number;
};

// Chaque paiement reçu dans le mois, partagé entre l'entreprise et l'indépendant, du plus récent au plus ancien
export function repartitionParPaiement(
  paiements: PaiementPourCalcul[],
  tauxCotisations: number,
  aujourdhui: string
): PartPaiement[] {
  const moisCourant = aujourdhui.slice(0, 7);

  return paiements
    .filter((paiement) => paiement.paye_le.slice(0, 7) === moisCourant)
    .map((paiement) => {
      const montant = enCentimes(paiement.montant);
      const pourEntreprise = Math.round(montant * tauxCotisations);

      return {
        facture_id: paiement.facture_id,
        paye_le: paiement.paye_le,
        montant: montant / 100,
        pourEntreprise: pourEntreprise / 100,
        pourToi: (montant - pourEntreprise) / 100,
      };
    })
    .sort((a, b) => b.paye_le.localeCompare(a.paye_le));
}

export type MoisHistorique = {
  // AAAA-MM
  mois: string;
  encaisse: number;
  depenses: number;
};

// Mois précédent ou suivant, au format AAAA-MM
function decalerMois(mois: string, ecart: number): string {
  const [annee, numero] = mois.split("-").map(Number);
  const date = new Date(Date.UTC(annee, numero - 1 + ecart, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

// Encaissements et dépenses de l'entreprise (hors versements) des derniers mois, mois en cours compris
export function historiqueMensuel(
  paiements: PaiementPourCalcul[],
  depenses: DepensePourCalcul[],
  aujourdhui: string,
  nombreDeMois = 6
): MoisHistorique[] {
  const moisCourant = aujourdhui.slice(0, 7);
  const lignes = new Map<string, { encaisse: number; depenses: number }>();

  for (let i = nombreDeMois - 1; i >= 0; i--) {
    lignes.set(decalerMois(moisCourant, -i), { encaisse: 0, depenses: 0 });
  }

  for (const paiement of paiements) {
    const ligne = lignes.get(paiement.paye_le.slice(0, 7));
    if (ligne) ligne.encaisse += enCentimes(paiement.montant);
  }

  for (const depense of depenses) {
    const ligne = lignes.get(depense.payee_le.slice(0, 7));
    if (ligne && depense.categorie !== "versement") ligne.depenses += enCentimes(depense.montant);
  }

  return [...lignes].map(([mois, ligne]) => ({
    mois,
    encaisse: ligne.encaisse / 100,
    depenses: ligne.depenses / 100,
  }));
}

export type BilanAnnuel = {
  chiffreAffaires: number;
  depenses: number;
  // Chiffre d'affaires encaissé − dépenses de l'entreprise
  resultat: number;
  verse: number;
};

// Depuis le 1er janvier de l'année en cours
export function bilanAnnuel(
  paiements: PaiementPourCalcul[],
  depenses: DepensePourCalcul[],
  aujourdhui: string
): BilanAnnuel {
  const annee = aujourdhui.slice(0, 4);

  let encaisse = 0;
  let depense = 0;
  let verse = 0;

  for (const paiement of paiements) {
    if (paiement.paye_le.startsWith(annee)) encaisse += enCentimes(paiement.montant);
  }

  for (const ligne of depenses) {
    if (!ligne.payee_le.startsWith(annee)) continue;
    if (ligne.categorie === "versement") verse += enCentimes(ligne.montant);
    else depense += enCentimes(ligne.montant);
  }

  return {
    chiffreAffaires: encaisse / 100,
    depenses: depense / 100,
    resultat: (encaisse - depense) / 100,
    verse: verse / 100,
  };
}

export type TotalCategorie = { categorie: CategorieDepense; montant: number };

// Dépenses de l'entreprise de l'année par catégorie, de la plus lourde à la plus légère
export function depensesParCategorie(depenses: DepensePourCalcul[], aujourdhui: string): TotalCategorie[] {
  const annee = aujourdhui.slice(0, 4);
  const totaux = new Map<CategorieDepense, number>();

  for (const ligne of depenses) {
    if (ligne.categorie === "versement" || !ligne.payee_le.startsWith(annee)) continue;
    totaux.set(ligne.categorie, (totaux.get(ligne.categorie) ?? 0) + enCentimes(ligne.montant));
  }

  return [...totaux]
    .map(([categorie, centimes]) => ({ categorie, montant: centimes / 100 }))
    .sort((a, b) => b.montant - a.montant);
}
