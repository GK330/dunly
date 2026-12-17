import { echapperHtml, formuleAppel, paragraphesHtml, sujetAvecEntreprise } from "@/lib/html";

// E-mail qui transmet une facture au client : logique sans dépendance au serveur, testable.

export type DonneesEnvoiFacture = {
  numero: string;
  montant: string;
  dateFacture: string;
  echeance: string;
  // Facture déjà réglée en partie : montants formatés
  reglement: { dejaRegle: string; resteAPayer: string } | null;
  // Le PDF de la facture part en pièce jointe
  avecPdf: boolean;
  signature: string;
  // Nom du client, nom de l'entreprise et objet de la prestation : ils personnalisent le message
  client?: string | null;
  entreprise?: string | null;
  objet?: string | null;
};

// Le message est rédigé comme une personne l'écrirait : nom du client, prestation concernée,
// phrases complètes. Un e-mail anonyme réduit à « facture n°, montant » part en indésirable.
export function composerEmailFacture(donnees: DonneesEnvoiFacture) {
  const objet = donnees.objet?.trim();
  const facture = `la facture ${donnees.numero}${objet ? ` pour « ${objet} »` : ""}`;

  const corps = [
    donnees.avecPdf
      ? `Comme convenu, voici en pièce jointe ${facture} : ${donnees.montant}, à régler avant le ${donnees.echeance}.`
      : `Comme convenu, voici le récapitulatif de ${facture}, émise le ${donnees.dateFacture} : ${donnees.montant}, à régler avant le ${donnees.echeance}.`,
    ...(donnees.reglement
      ? [
          `Vous avez déjà réglé ${donnees.reglement.dejaRegle}. Reste à payer : ${donnees.reglement.resteAPayer}.`,
        ]
      : []),
    "Si vous avez la moindre question, il suffit de répondre à ce message.",
  ];

  const html = [
    `<p>${echapperHtml(formuleAppel(donnees.client))}</p>`,
    ...corps.map((paragraphe) => `<p>${echapperHtml(paragraphe)}</p>`),
    paragraphesHtml(donnees.signature.trim() || "Cordialement"),
  ].join("\n");

  return {
    sujet: sujetAvecEntreprise(
      donnees.entreprise,
      objet ? `${objet} (facture ${donnees.numero})` : `facture ${donnees.numero}`
    ),
    html,
  };
}

// Message WhatsApp qui présente la facture (le PDF est à joindre à la main)
export function messageWhatsAppFacture(donnees: Omit<DonneesEnvoiFacture, "avecPdf">): string {
  return [
    "Bonjour,",
    "",
    `Voici votre facture n° ${donnees.numero}, d'un montant de ${donnees.montant}, à régler avant le ${donnees.echeance}.`,
    ...(donnees.reglement
      ? [`Déjà réglé : ${donnees.reglement.dejaRegle}. Reste à payer : ${donnees.reglement.resteAPayer}.`]
      : []),
    "",
    donnees.signature.trim() || "Cordialement",
  ].join("\n");
}

// Nom du PDF joint : sans caractère gênant pour une messagerie
export function nomFichierFacture(numero: string): string {
  return `facture-${numero.replace(/[^\w.-]+/g, "_")}.pdf`;
}
