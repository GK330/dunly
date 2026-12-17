import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { MODES_PAIEMENT, phraseRecu, type DonneesRecu } from "@/lib/recu";

// Page A4, en points
export const LARGEUR = 595.28;
export const HAUTEUR = 841.89;
export const MARGE = 56;

export const NOIR = rgb(0.13, 0.1, 0.08);
export const GRIS = rgb(0.42, 0.4, 0.38);
export const ORANGE = rgb(0.94, 0.38, 0.11);
export const FOND = rgb(0.97, 0.96, 0.94);

// Les polices standard d'un PDF ne connaissent que l'alphabet latin occidental :
// les espaces insécables deviennent des espaces, tout autre caractère inconnu un « ? »
const CARACTERES_ACCEPTES = "’‘“”–—…œŒ€•";

export function nettoyer(texte: string): string {
  return [...texte.replace(/[   ]/g, " ").replace(/	/g, " ")]
    .map((caractere) =>
      caractere.charCodeAt(0) <= 0xff || CARACTERES_ACCEPTES.includes(caractere) ? caractere : "?"
    )
    .join("");
}

// Coupe un texte en lignes qui tiennent dans la largeur donnée
export function couperEnLignes(texte: string, police: PDFFont, taille: number, largeur: number): string[] {
  const lignes: string[] = [];

  for (const paragraphe of nettoyer(texte).split("\n")) {
    let ligne = "";

    for (const mot of paragraphe.split(" ")) {
      const essai = ligne ? `${ligne} ${mot}` : mot;
      if (ligne && police.widthOfTextAtSize(essai, taille) > largeur) {
        lignes.push(ligne);
        ligne = mot;
      } else {
        ligne = essai;
      }
    }

    lignes.push(ligne);
  }

  return lignes;
}

export type Style = { police: PDFFont; taille: number; couleur?: ReturnType<typeof rgb> };

export function ecrire(page: PDFPage, texte: string, x: number, y: number, style: Style) {
  page.drawText(nettoyer(texte), {
    x,
    y,
    size: style.taille,
    font: style.police,
    color: style.couleur ?? NOIR,
  });
}

export function ecrireADroite(page: PDFPage, texte: string, y: number, style: Style, retrait = 0) {
  const propre = nettoyer(texte);
  const largeur = style.police.widthOfTextAtSize(propre, style.taille);
  ecrire(page, propre, LARGEUR - MARGE - retrait - largeur, y, style);
}

// Fabrique le PDF du reçu. Toutes les valeurs viennent de la base, aucune de l'IA.
export async function genererPdfRecu(donnees: DonneesRecu): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Reçu ${donnees.numeroRecu}`);
  pdf.setAuthor(nettoyer(donnees.emetteur));

  const page = pdf.addPage([LARGEUR, HAUTEUR]);
  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const gras = await pdf.embedFont(StandardFonts.HelveticaBold);

  // En-tête : émetteur à gauche, titre et numéro à droite
  let y = HAUTEUR - MARGE - 6;
  const emetteur = couperEnLignes(donnees.emetteur || "Reçu de paiement", gras, 16, 270)[0];
  ecrire(page, emetteur, MARGE, y, { police: gras, taille: 16 });
  ecrireADroite(page, "REÇU DE PAIEMENT", y, { police: gras, taille: 16, couleur: ORANGE });

  ecrireADroite(page, `N° ${donnees.numeroRecu}`, y - 20, { police: gras, taille: 11 });
  ecrireADroite(page, `Date : ${donnees.datePaiement}`, y - 35, { police: normal, taille: 10, couleur: GRIS });

  y -= 18;
  for (const ligne of couperEnLignes(donnees.coordonnees, normal, 9.5, 250).slice(0, 8)) {
    if (ligne) ecrire(page, ligne, MARGE, y, { police: normal, taille: 9.5, couleur: GRIS });
    y -= 13;
  }

  y = Math.min(y, HAUTEUR - MARGE - 70) - 22;
  page.drawLine({
    start: { x: MARGE, y },
    end: { x: LARGEUR - MARGE, y },
    thickness: 1.5,
    color: ORANGE,
  });

  // Client
  y -= 34;
  ecrire(page, "REÇU DE", MARGE, y, { police: gras, taille: 8.5, couleur: GRIS });
  y -= 17;
  ecrire(page, donnees.client, MARGE, y, { police: gras, taille: 13 });
  if (donnees.clientEmail) {
    y -= 15;
    ecrire(page, donnees.clientEmail, MARGE, y, { police: normal, taille: 10, couleur: GRIS });
  }

  // Encadré : détail du paiement
  const lignes: [string, string][] = [
    ["Facture réglée", `n° ${donnees.numeroFacture}`],
    ["Date de la facture", donnees.dateFacture],
    ["Date du paiement", donnees.datePaiement],
    ["Mode de paiement", MODES_PAIEMENT[donnees.mode]],
    ["Montant de la facture", donnees.montantFacture],
    // Facture réglée en plusieurs fois : situation après ce paiement
    ...(donnees.paiementUnique
      ? []
      : ([
          ["Total réglé à ce jour", donnees.totalRegle],
          ["Reste à payer", donnees.resteAPayer],
        ] as [string, string][])),
  ];
  const hauteurEncadre = 26 * lignes.length + 62;

  y -= 30;
  page.drawRectangle({
    x: MARGE,
    y: y - hauteurEncadre,
    width: LARGEUR - 2 * MARGE,
    height: hauteurEncadre,
    color: FOND,
  });

  let yLigne = y - 28;
  for (const [libelle, valeur] of lignes) {
    ecrire(page, libelle, MARGE + 18, yLigne, { police: normal, taille: 10.5, couleur: GRIS });
    ecrireADroite(page, valeur, yLigne, { police: normal, taille: 10.5 }, 18);
    yLigne -= 26;
  }

  yLigne -= 4;
  page.drawLine({
    start: { x: MARGE + 18, y: yLigne + 16 },
    end: { x: LARGEUR - MARGE - 18, y: yLigne + 16 },
    thickness: 0.6,
    color: GRIS,
  });
  ecrire(page, donnees.paiementUnique ? "Montant réglé" : "Montant de ce paiement", MARGE + 18, yLigne - 8, { police: gras, taille: 12 });
  // Décalé de la marge intérieure de l'encadré
  const montant = nettoyer(donnees.montant);
  ecrire(page, montant, LARGEUR - MARGE - 18 - gras.widthOfTextAtSize(montant, 15), yLigne - 9, {
    police: gras,
    taille: 15,
  });

  // Phrase de confirmation
  y = y - hauteurEncadre - 34;
  for (const ligne of couperEnLignes(phraseRecu(donnees), normal, 11, LARGEUR - 2 * MARGE)) {
    ecrire(page, ligne, MARGE, y, { police: normal, taille: 11 });
    y -= 16;
  }

  // Signature
  y -= 26;
  for (const ligne of couperEnLignes(donnees.signature || donnees.emetteur, normal, 10.5, 260).slice(0, 8)) {
    if (ligne) ecrire(page, ligne, MARGE, y, { police: normal, taille: 10.5 });
    y -= 14;
  }

  ecrire(page, `Reçu ${donnees.numeroRecu} · document généré automatiquement`, MARGE, MARGE - 18, {
    police: normal,
    taille: 8,
    couleur: GRIS,
  });

  return pdf.save();
}
