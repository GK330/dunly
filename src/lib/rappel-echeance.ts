import { echapperHtml, formuleAppel, paragraphesHtml, sujetAvecEntreprise } from "@/lib/html";

// Rappel envoyé au client juste avant l'échéance de sa facture, avec le RIB en pièce jointe.
// Logique sans dépendance au serveur, testable.

export const TAILLE_MAX_RIB = 5 * 1024 * 1024;
export const TYPES_RIB = ["application/pdf", "image/jpeg", "image/png"];

// Le RIB est déposé dans le dossier de l'utilisateur : <userId>/rib/<uuid>
export function cheminRib(userId: string, identifiant: string): string {
  return `${userId}/rib/${identifiant}`;
}

// Le rappel part la veille de l'échéance. Si l'application n'a pas tourné ce jour-là,
// il part encore le jour de l'échéance ; après, c'est le rôle des relances.
export function estJourDuRappel(echeance: string, aujourdhui: string, demain: string): boolean {
  return echeance === aujourdhui || echeance === demain;
}

export type DonneesRappel = {
  client: string | null;
  entreprise: string | null;
  numero: string;
  objet: string | null;
  // Montant et date déjà formatés
  montant: string;
  echeance: string;
  // Position de l'échéance par rapport au jour de l'envoi
  quand: "demain" | "aujourdhui" | "autre";
  reglement: { dejaRegle: string; resteAPayer: string } | null;
  // Facture payée en plusieurs fois : l'échéance rappelée et ce qu'il faut régler pour elle
  tranche?: { rang: number; nombre: number; aRegler: string } | null;
  avecFacture: boolean;
  avecRib: boolean;
  signature: string;
};

export function composerRappelEcheance(donnees: DonneesRappel) {
  const objet = donnees.objet?.trim();
  const facture = `la facture ${donnees.numero}${objet ? ` pour « ${objet} »` : ""}, d'un montant de ${donnees.montant},`;

  const echeance =
    donnees.quand === "demain"
      ? `arrive à échéance demain, le ${donnees.echeance}`
      : donnees.quand === "aujourdhui"
        ? `arrive à échéance aujourd'hui, le ${donnees.echeance}`
        : `est à régler pour le ${donnees.echeance}`;

  const pieces =
    donnees.avecFacture && donnees.avecRib
      ? "Vous trouverez en pièces jointes la facture et notre RIB pour le virement."
      : donnees.avecRib
        ? "Vous trouverez notre RIB en pièce jointe pour le virement."
        : donnees.avecFacture
          ? "Vous trouverez la facture en pièce jointe."
          : null;

  const tranche = donnees.tranche;
  const quandTranche =
    donnees.quand === "demain"
      ? `tombe demain, le ${donnees.echeance}`
      : donnees.quand === "aujourdhui"
        ? `tombe aujourd'hui, le ${donnees.echeance}`
        : `tombe le ${donnees.echeance}`;

  const annonce = tranche
    ? [
        `Un petit rappel : l'échéance ${tranche.rang} sur ${tranche.nombre} de la facture ${donnees.numero}${objet ? ` pour « ${objet} »` : ""} ${quandTranche}, avec ${tranche.aRegler} à régler.`,
        `Montant total de la facture : ${donnees.montant}${donnees.reglement ? `, dont ${donnees.reglement.dejaRegle} déjà réglés` : ""}.`,
      ]
    : [
        `Un petit rappel : ${facture} ${echeance}.`,
        ...(donnees.reglement
          ? [`Vous avez déjà réglé ${donnees.reglement.dejaRegle} : il reste ${donnees.reglement.resteAPayer} à payer.`]
          : []),
      ];

  const corps = [
    ...annonce,
    ...(pieces ? [pieces] : []),
    "Si votre règlement est déjà parti, ne tenez pas compte de ce message. Pour toute question, il suffit d'y répondre.",
  ];

  const html = [
    `<p>${echapperHtml(formuleAppel(donnees.client))}</p>`,
    ...corps.map((paragraphe) => `<p>${echapperHtml(paragraphe)}</p>`),
    paragraphesHtml(donnees.signature.trim() || "Cordialement"),
  ].join("\n");

  return {
    sujet: sujetAvecEntreprise(donnees.entreprise, `échéance de la facture ${donnees.numero}`),
    html,
  };
}
