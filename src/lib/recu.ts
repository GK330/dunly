import { echapperHtml, paragraphesHtml } from "@/lib/html";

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
  montant: string;
  mode: ModePaiement;
  datePaiement: string;
  signature: string;
};

export function phraseRecu(donnees: DonneesRecu): string {
  return `Nous confirmons avoir reçu de ${donnees.client} la somme de ${donnees.montant}, en règlement intégral de la facture n° ${donnees.numeroFacture}.`;
}

// E-mail qui accompagne le reçu en pièce jointe
export function composerEmailRecu(donnees: DonneesRecu) {
  const recapitulatif = [
    `Reçu n° ${donnees.numeroRecu}`,
    `Facture n° ${donnees.numeroFacture}`,
    `Montant réglé : ${donnees.montant}`,
    `Payé le ${donnees.datePaiement} · ${MODES_PAIEMENT[donnees.mode]}`,
  ];

  const corps =
    "Nous avons bien reçu votre paiement et vous en remercions. Vous trouverez votre reçu en pièce jointe.";

  const html = [
    "<p>Bonjour,</p>",
    `<p>${echapperHtml(corps)}</p>`,
    `<p style="padding:12px;background:#f3f4f6">${recapitulatif.map(echapperHtml).join("<br>")}</p>`,
    paragraphesHtml(donnees.signature.trim() || "Cordialement"),
  ].join("\n");

  return { sujet: `Reçu de paiement : facture n° ${donnees.numeroFacture}`, html };
}
