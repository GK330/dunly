import "server-only";
import { PDFDocument, StandardFonts, type PDFPage } from "pdf-lib";
import { formaterMontant } from "@/lib/facture";
import { totalLigne, type Ligne, type TypeDocument } from "@/lib/lignes";
import type { LogoEntreprise } from "@/lib/logo-serveur";
import {
  couperEnLignes,
  ecrire,
  ecrireADroite,
  FOND,
  GRIS,
  HAUTEUR,
  LARGEUR,
  MARGE,
  nettoyer,
  ORANGE,
} from "@/lib/recu-pdf";

// PDF d'une facture ou d'un devis créé dans l'application.
// Toutes les valeurs viennent de la saisie de l'utilisateur, aucune de l'IA.

export type DonneesDocument = {
  logo: LogoEntreprise;
  type: TypeDocument;
  numero: string;
  emetteur: string;
  coordonnees: string;
  client: { nom: string; email: string | null; telephone: string | null };
  objet: string | null;
  // Dates déjà formatées (JJ/MM/AAAA)
  dateEmission: string;
  // Échéance d'une facture, ou fin de validité d'un devis
  dateLimite: string;
  // Facture payée en plusieurs fois : chaque échéance, date déjà formatée
  echeancier?: { date: string; montant: number }[] | null;
  lignes: Ligne[];
  total: number;
  // Modalités de paiement et mentions, saisies dans les paramètres
  mentions: string;
};

const TITRES = {
  facture: { titre: "FACTURE", destinataire: "FACTURÉ À", limite: "Échéance", total: "Total à payer" },
  devis: { titre: "DEVIS", destinataire: "DEVIS POUR", limite: "Valable jusqu'au", total: "Total du devis" },
};

const LARGEUR_LOGO = 62;

// Colonnes du tableau : bord droit de chaque colonne chiffrée
const X_QUANTITE = 360;
const X_PRIX = 455;
const LARGEUR_DESIGNATION = 250;

const nombre = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });

export async function genererPdfDocument(donnees: DonneesDocument): Promise<Uint8Array> {
  const titres = TITRES[donnees.type];

  const pdf = await PDFDocument.create();
  pdf.setTitle(`${titres.titre} ${donnees.numero}`);
  pdf.setAuthor(nettoyer(donnees.emetteur));

  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const gras = await pdf.embedFont(StandardFonts.HelveticaBold);
  const logo =
    donnees.logo.type === "image/png"
      ? await pdf.embedPng(donnees.logo.contenu)
      : await pdf.embedJpg(donnees.logo.contenu);

  let page: PDFPage = pdf.addPage([LARGEUR, HAUTEUR]);

  // Écrit un texte aligné à droite sur une abscisse donnée
  const aDroiteDe = (texte: string, x: number, y: number, police = normal, taille = 10) => {
    const propre = nettoyer(texte);
    ecrire(page, propre, x - police.widthOfTextAtSize(propre, taille), y, { police, taille });
  };

  // En-tête : logo et émetteur à gauche, titre et numéro à droite
  let y = HAUTEUR - MARGE;
  // Un logo très haut est limité en hauteur pour ne pas repousser tout le document
  const hauteurLogo = Math.min((LARGEUR_LOGO * logo.height) / logo.width, LARGEUR_LOGO * 1.4);
  const largeurLogo = (hauteurLogo * logo.width) / logo.height;
  page.drawImage(logo, { x: MARGE, y: y - hauteurLogo + 8, width: largeurLogo, height: hauteurLogo });

  const xEmetteur = MARGE + LARGEUR_LOGO + 14;
  ecrire(page, couperEnLignes(donnees.emetteur || " ", gras, 15, 220)[0], xEmetteur, y - 6, {
    police: gras,
    taille: 15,
  });
  let yCoordonnees = y - 22;
  for (const ligne of couperEnLignes(donnees.coordonnees, normal, 9, 220).slice(0, 7)) {
    if (ligne) ecrire(page, ligne, xEmetteur, yCoordonnees, { police: normal, taille: 9, couleur: GRIS });
    yCoordonnees -= 12;
  }

  ecrireADroite(page, titres.titre, y - 8, { police: gras, taille: 22, couleur: ORANGE });
  ecrireADroite(page, `N° ${donnees.numero}`, y - 28, { police: gras, taille: 11 });

  y = Math.min(yCoordonnees, y - hauteurLogo) - 12;
  page.drawLine({ start: { x: MARGE, y }, end: { x: LARGEUR - MARGE, y }, thickness: 1.5, color: ORANGE });

  // Destinataire à gauche, dates à droite
  y -= 30;
  ecrire(page, titres.destinataire, MARGE, y, { police: gras, taille: 8.5, couleur: GRIS });
  ecrireADroite(page, `Date : ${donnees.dateEmission}`, y, { police: normal, taille: 10 });
  y -= 17;
  ecrire(page, couperEnLignes(donnees.client.nom, gras, 13, 300)[0], MARGE, y, { police: gras, taille: 13 });
  ecrireADroite(
    page,
    donnees.echeancier
      ? `Paiement en ${donnees.echeancier.length} fois`
      : `${titres.limite} : ${donnees.dateLimite}`,
    y,
    { police: gras, taille: 10 }
  );
  for (const contact of [donnees.client.email, donnees.client.telephone]) {
    if (!contact) continue;
    y -= 14;
    ecrire(page, contact, MARGE, y, { police: normal, taille: 10, couleur: GRIS });
  }

  if (donnees.objet) {
    y -= 26;
    for (const ligne of couperEnLignes(`Objet : ${donnees.objet}`, normal, 10.5, LARGEUR - 2 * MARGE)) {
      ecrire(page, ligne, MARGE, y, { police: normal, taille: 10.5 });
      y -= 14;
    }
    y += 14;
  }

  // Tableau des lignes
  const enTeteTableau = () => {
    page.drawRectangle({ x: MARGE, y: y - 8, width: LARGEUR - 2 * MARGE, height: 24, color: FOND });
    ecrire(page, "Désignation", MARGE + 10, y, { police: gras, taille: 9.5, couleur: GRIS });
    aDroiteDe("Qté", X_QUANTITE, y, gras, 9.5);
    aDroiteDe("Prix unitaire", X_PRIX, y, gras, 9.5);
    aDroiteDe("Total", LARGEUR - MARGE - 10, y, gras, 9.5);
    y -= 28;
  };

  y -= 30;
  enTeteTableau();

  for (const ligne of donnees.lignes) {
    const texte = couperEnLignes(ligne.designation, normal, 10, LARGEUR_DESIGNATION);
    const hauteur = texte.length * 13 + 9;

    // Plus de place sur la page : la suite du tableau continue sur une nouvelle page
    if (y - hauteur < MARGE + 40) {
      page = pdf.addPage([LARGEUR, HAUTEUR]);
      y = HAUTEUR - MARGE - 10;
      enTeteTableau();
    }

    texte.forEach((morceau, rang) => {
      ecrire(page, morceau, MARGE + 10, y - rang * 13, { police: normal, taille: 10 });
    });
    aDroiteDe(nombre.format(ligne.quantite), X_QUANTITE, y);
    aDroiteDe(formaterMontant(ligne.prix_unitaire), X_PRIX, y);
    aDroiteDe(formaterMontant(totalLigne(ligne)), LARGEUR - MARGE - 10, y);

    y -= hauteur;
    page.drawLine({
      start: { x: MARGE, y: y + 8 },
      end: { x: LARGEUR - MARGE, y: y + 8 },
      thickness: 0.5,
      color: FOND,
    });
  }

  // Total, puis mentions : sur une nouvelle page s'il ne reste pas assez de place
  const mentions = couperEnLignes(donnees.mentions, normal, 9.5, LARGEUR - 2 * MARGE).slice(0, 14);
  const echeances = donnees.echeancier ?? [];
  const hauteurEcheancier = echeances.length > 0 ? 35 + echeances.length * 15 : 0;
  if (y - 70 - hauteurEcheancier - mentions.length * 13 < MARGE + 20) {
    page = pdf.addPage([LARGEUR, HAUTEUR]);
    y = HAUTEUR - MARGE - 10;
  }

  y -= 14;
  const largeurTotal = 250;
  page.drawRectangle({
    x: LARGEUR - MARGE - largeurTotal,
    y: y - 14,
    width: largeurTotal,
    height: 36,
    color: FOND,
  });
  ecrire(page, titres.total, LARGEUR - MARGE - largeurTotal + 12, y, { police: gras, taille: 11 });
  aDroiteDe(formaterMontant(donnees.total), LARGEUR - MARGE - 12, y - 1, gras, 14);

  if (echeances.length > 0) {
    y -= 50;
    ecrire(page, "ÉCHÉANCIER", MARGE, y, { police: gras, taille: 8.5, couleur: GRIS });
    for (const [rang, echeance] of echeances.entries()) {
      y -= 15;
      ecrire(page, `${rang + 1}. À régler au plus tard le ${echeance.date}`, MARGE, y, {
        police: normal,
        taille: 10,
      });
      aDroiteDe(formaterMontant(echeance.montant), MARGE + 330, y, gras, 10);
    }
  }

  if (mentions.some(Boolean)) {
    y -= echeances.length > 0 ? 30 : 50;
    ecrire(page, "MODALITÉS ET MENTIONS", MARGE, y, { police: gras, taille: 8.5, couleur: GRIS });
    y -= 15;
    for (const ligne of mentions) {
      if (ligne) ecrire(page, ligne, MARGE, y, { police: normal, taille: 9.5 });
      y -= 13;
    }
  }

  // Pied de page sur chaque page
  const pages = pdf.getPages();
  pages.forEach((feuille, rang) => {
    ecrire(
      feuille,
      `${titres.titre === "DEVIS" ? "Devis" : "Facture"} ${donnees.numero} · page ${rang + 1}/${pages.length}`,
      MARGE,
      MARGE - 22,
      { police: normal, taille: 8, couleur: GRIS }
    );
  });

  return pdf.save();
}
