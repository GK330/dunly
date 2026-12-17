import { echapperHtml, formuleAppel, paragraphesHtml, sujetAvecEntreprise } from "@/lib/html";

// Reçu de paiement : logique sans dépendance au serveur, entièrement testable.

export const MODES_PAIEMENT = {
  virement: "Virement bancaire",
  especes: "Espèces",
  mobile_money: "Mobile money",
  cheque: "Chèque",
  carte: "Carte bancaire",
  autre: "Autre",
} as const;

export type ModePaiement = keyof typeof MODES_PAIEMENT;

export function estModePaiement(valeur: unknown): valeur is ModePaiement {
  return typeof valeur === "string" && Object.hasOwn(MODES_PAIEMENT, valeur);
}

// Numérotation continue par année : R-2026-0001, R-2026-0002…
export function prefixeRecu(annee: number): string {
  return `R-${annee}-`;
}

// Numéro qui suit le dernier numéro attribué de l'année (null : aucun reçu cette année-là)
export function numeroRecuSuivant(annee: number, dernierNumero: string | null): string {
  const prefixe = prefixeRecu(annee);
  const rang = dernierNumero?.startsWith(prefixe) ? Number(dernierNumero.slice(prefixe.length)) : 0;
  const suivant = Number.isInteger(rang) && rang > 0 ? rang + 1 : 1;

  return `${prefixe}${String(suivant).padStart(4, "0")}`;
}

export type DonneesRecu = {
  numeroRecu: string;
  // Émetteur : nom affiché et coordonnées saisis dans les paramètres
  emetteur: string;
  coordonnees: string;
  client: string;
  clientEmail: string | null;
  numeroFacture: string;
  dateFacture: string;
  // Montant de ce paiement
  montant: string;
  mode: ModePaiement;
  datePaiement: string;
  // Situation de la facture après ce paiement
  montantFacture: string;
  totalRegle: string;
  resteAPayer: string;
  // Ce paiement couvre à lui seul toute la facture
  paiementUnique: boolean;
  soldee: boolean;
  signature: string;
};

export function phraseRecu(donnees: DonneesRecu): string {
  const debut = `Nous confirmons avoir reçu de ${donnees.client} la somme de ${donnees.montant}`;

  if (donnees.paiementUnique) {
    return `${debut}, en règlement intégral de la facture n° ${donnees.numeroFacture}.`;
  }
  if (donnees.soldee) {
    return `${debut}, en règlement du solde de la facture n° ${donnees.numeroFacture}, désormais entièrement réglée.`;
  }
  return `${debut}, en règlement partiel de la facture n° ${donnees.numeroFacture}. Reste à payer : ${donnees.resteAPayer}.`;
}

// E-mail qui accompagne le reçu en pièce jointe
export function composerEmailRecu(donnees: DonneesRecu) {
  // Rédigé en phrases, au nom du client : un message anonyme réduit à une liste de montants
  // part en indésirable
  const corps = [
    `Nous avons bien reçu votre paiement de ${donnees.montant} du ${donnees.datePaiement} (${MODES_PAIEMENT[donnees.mode].toLowerCase()}) pour la facture ${donnees.numeroFacture}, et nous vous en remercions.`,
    ...(donnees.paiementUnique
      ? []
      : [
          `Total réglé : ${donnees.totalRegle} sur ${donnees.montantFacture}. Reste à payer : ${donnees.resteAPayer}.`,
        ]),
    `Votre reçu ${donnees.numeroRecu} est en pièce jointe.`,
  ];

  const html = [
    `<p>${echapperHtml(formuleAppel(donnees.client))}</p>`,
    ...corps.map((paragraphe) => `<p>${echapperHtml(paragraphe)}</p>`),
    paragraphesHtml(donnees.signature.trim() || "Cordialement"),
  ].join("\n");

  return {
    sujet: sujetAvecEntreprise(
      donnees.emetteur,
      `paiement bien reçu (facture ${donnees.numeroFacture})`
    ),
    html,
  };
}
