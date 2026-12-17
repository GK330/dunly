import { CATEGORIES_DEPENSE, type CategorieDepense } from "@/lib/depenses";
import { enEuros } from "@/lib/paiements";
import { MODES_PAIEMENT, type ModePaiement } from "@/lib/recu";

// Export des revenus et des dépenses d'une année pour le comptable, au format CSV lisible par Excel
// (séparateur point-virgule, virgule décimale). Logique sans dépendance au serveur.

export type RevenuExporte = {
  paye_le: string;
  montant: number;
  mode_paiement: ModePaiement;
  facture: string | null;
  client: string | null;
};

export type DepenseExportee = {
  payee_le: string;
  montant: number;
  categorie: CategorieDepense;
  libelle: string;
};

const EN_TETES = ["Date", "Type", "Libellé", "Catégorie", "Client", "Facture", "Montant FCFA", "Montant EUR"];

// Une cellule qui contient un séparateur, un guillemet ou un retour à la ligne est mise entre guillemets.
// Un texte commençant par = + - @ est neutralisé : Excel l'exécuterait comme une formule.
function cellule(valeur: string | number): string {
  let texte = typeof valeur === "number" ? String(valeur).replace(".", ",") : valeur;
  if (typeof valeur === "string" && /^[=+\-@]/.test(texte)) texte = `'${texte}`;
  return /[";\n\r]/.test(texte) ? `"${texte.replace(/"/g, '""')}"` : texte;
}

const dateFrancaise = (date: string) => date.slice(0, 10).split("-").reverse().join("/");

export function composerExport(annee: number, revenus: RevenuExporte[], depenses: DepenseExportee[]): string {
  type Ligne = { date: string; cellules: (string | number)[] };

  const lignes: Ligne[] = [
    ...revenus.map((revenu) => ({
      date: revenu.paye_le,
      cellules: [
        dateFrancaise(revenu.paye_le),
        "Revenu",
        revenu.facture ? `Paiement de la facture ${revenu.facture}` : "Paiement",
        MODES_PAIEMENT[revenu.mode_paiement],
        revenu.client ?? "",
        revenu.facture ?? "",
        Number(revenu.montant),
        enEuros(Number(revenu.montant)),
      ],
    })),
    ...depenses.map((depense) => ({
      date: depense.payee_le,
      cellules: [
        dateFrancaise(depense.payee_le),
        depense.categorie === "versement" ? "Versement personnel" : "Dépense",
        depense.libelle,
        CATEGORIES_DEPENSE[depense.categorie],
        "",
        "",
        -Number(depense.montant),
        -enEuros(Number(depense.montant)),
      ],
    })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  // Totaux en centimes entiers
  const somme = (montants: number[]) => montants.reduce((total, montant) => total + Math.round(montant * 100), 0) / 100;
  const totalRevenus = somme(revenus.map((revenu) => Number(revenu.montant)));
  const totalDepenses = somme(
    depenses.filter((d) => d.categorie !== "versement").map((d) => Number(d.montant))
  );
  const totalVersements = somme(
    depenses.filter((d) => d.categorie === "versement").map((d) => Number(d.montant))
  );

  const total = (libelle: string, montant: number) => ["", "", libelle, "", "", "", montant, enEuros(montant)];

  const tableau = [
    EN_TETES,
    ...lignes.map((ligne) => ligne.cellules),
    [],
    total(`Total des revenus ${annee}`, totalRevenus),
    total(`Total des dépenses ${annee}`, -totalDepenses),
    total(`Résultat ${annee} (revenus − dépenses)`, Math.round((totalRevenus - totalDepenses) * 100) / 100),
    total(`Versements personnels ${annee}`, -totalVersements),
  ];

  // BOM en tête : Excel reconnaît ainsi les accents
  return `﻿${tableau.map((ligne) => ligne.map(cellule).join(";")).join("\r\n")}\r\n`;
}
