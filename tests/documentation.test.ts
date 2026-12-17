import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { actionPourCategorie, LIBELLES_CATEGORIE, type Categorie } from "@/lib/classification";
import { CATEGORIES_DEPENSE } from "@/lib/depenses";
import { STATUTS_DEVIS } from "@/lib/devis";
import { DELAI_PAIEMENT_PAR_DEFAUT } from "@/lib/extraction";
import { joursEntre, LIBELLES_STATUT } from "@/lib/facture";
import { LIGNES_MAX, numeroSuivant } from "@/lib/lignes";
import { FCFA_PAR_EURO } from "@/lib/paiements";
import { PARAMETRES_PAR_DEFAUT } from "@/lib/parametres";
import { MODES_PAIEMENT, numeroRecuSuivant } from "@/lib/recu";
import {
  DELAI_MIN_ENTRE_RELANCES,
  LIBELLES_NIVEAU,
  LIBELLES_STATUT_RELANCE,
  SEUILS_RELANCE,
} from "@/lib/relances";
import { creerCodeLiaison, lireCodeLiaison } from "@/lib/telegram";

// La documentation (docs/) est lue par les agents et publiée en ligne : ces tests l'empêchent
// de contredire le code. Une règle métier modifiée dans le code fait échouer le déploiement
// tant que la page qui la décrit n'est pas mise à jour (voir docs/contribuer.md).

const RACINE = process.cwd();
const DOCS = path.join(RACINE, "docs");

function lire(chemin: string): string {
  return fs.readFileSync(path.join(DOCS, chemin), "utf8").replace(/\r\n/g, "\n");
}

function pagesMarkdown(dossier = DOCS): string[] {
  return fs.readdirSync(dossier, { withFileTypes: true }).flatMap((entree) => {
    if (entree.name === "node_modules" || entree.name.startsWith(".")) return [];
    const chemin = path.join(dossier, entree.name);
    if (entree.isDirectory()) return pagesMarkdown(chemin);
    return entree.name.endsWith(".md") ? [chemin] : [];
  });
}

// Le texte sans les blocs de code : les exemples qu'ils contiennent ne sont pas de vrais liens
function sansCode(texte: string): string {
  return texte.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
}

// Lignes d'un tableau Markdown, découpées en cellules
function lignesDeTableau(texte: string): string[][] {
  return texte
    .split("\n")
    .filter((ligne) => ligne.startsWith("|") && !/^\|\s*-/.test(ligne))
    .map((ligne) =>
      ligne
        .slice(1, -1)
        .split("|")
        .map((cellule) => cellule.trim())
    );
}

describe("ADR", () => {
  const DOSSIER = path.join(DOCS, "adr");
  const fichiers = fs
    .readdirSync(DOSSIER)
    .filter((nom) => /^\d{4}-.+\.md$/.test(nom))
    .sort();
  const index = lire("adr/index.md");
  const STATUT =
    /^- \*\*Statut\*\* : (Proposé|Accepté|Abandonné|Remplacé par \[ADR-(\d{4})\]\(\.\/(\d{4}-[^)]+\.md)\))$/m;

  it("sont numérotés sans trou à partir de 0001", () => {
    expect(fichiers.length).toBeGreaterThan(0);
    fichiers.forEach((nom, rang) => expect(nom.slice(0, 4)).toBe(String(rang + 1).padStart(4, "0")));
  });

  it.each(fichiers)("%s : titre, statut et date valides", (nom) => {
    const texte = lire(`adr/${nom}`);
    const numero = nom.slice(0, 4);

    expect(texte.startsWith(`# ADR-${numero} : `)).toBe(true);
    expect(texte).toMatch(STATUT);
    expect(texte).toMatch(/^- \*\*Date\*\* : \d{4}-\d{2}-\d{2}$/m);
    for (const section of ["## Contexte", "## Décision", "## Conséquences"]) {
      expect(texte).toContain(section);
    }
  });

  it.each(fichiers)("%s : un remplacement est réciproque", (nom) => {
    const statut = STATUT.exec(lire(`adr/${nom}`))!;
    if (!statut[2]) return;

    const remplacant = statut[3];
    expect(fichiers).toContain(remplacant);
    expect(remplacant.slice(0, 4)).toBe(statut[2]);
    expect(remplacant > nom).toBe(true);
    expect(lire(`adr/${remplacant}`)).toMatch(new RegExp(`Remplace \\[ADR-${nom.slice(0, 4)}\\]`));
  });

  it.each(fichiers)("%s : figure dans l'index avec le bon statut", (nom) => {
    const statut = STATUT.exec(lire(`adr/${nom}`))!;
    const ligne = lignesDeTableau(index).find((cellules) => cellules[0].includes(`(./${nom})`));

    expect(ligne, `${nom} absent de l'index`).toBeDefined();
    expect(ligne![2]).toBe(statut[2] ? `Remplacé par ${statut[2]}` : statut[1]);
  });
});

describe("liens internes", () => {
  it.each(pagesMarkdown().map((chemin) => path.relative(DOCS, chemin)))("%s", (page) => {
    const texte = sansCode(lire(page));
    const cassés: string[] = [];

    for (const [, cible] of texte.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(https?:|mailto:|#)/.test(cible)) continue;

      let fichier = cible.split("#")[0];
      fichier = fichier.startsWith("/")
        ? path.join(DOCS, fichier)
        : path.join(DOCS, path.dirname(page), fichier);
      if (fichier.endsWith(path.sep) || fichier.endsWith("/")) fichier = path.join(fichier, "index.md");
      else if (!path.extname(fichier)) fichier += ".md";

      if (!fs.existsSync(fichier)) cassés.push(cible);
    }

    expect(cassés).toEqual([]);
  });
});

describe("variables d'environnement", () => {
  const exemple = fs.readFileSync(path.join(RACINE, ".env.example"), "utf8");
  const declarees = [...exemple.matchAll(/^([A-Z][A-Z0-9_]*)=/gm)].map((m) => m[1]);
  const configuration = lire("technique/configuration.md");

  it.each(declarees)("%s est décrite dans la configuration", (variable) => {
    expect(configuration).toContain(`\`${variable}\``);
  });

  it("chaque variable lue par le code figure dans .env.example", () => {
    const FOURNIES_PAR_LA_PLATEFORME = new Set(["NODE_ENV", "VERCEL_ENV", "NEXT_RUNTIME"]);
    const lues = new Set<string>();

    const parcourir = (dossier: string) => {
      for (const entree of fs.readdirSync(dossier, { withFileTypes: true })) {
        const chemin = path.join(dossier, entree.name);
        if (entree.isDirectory()) parcourir(chemin);
        else if (/\.tsx?$/.test(entree.name)) {
          for (const [, nom] of fs.readFileSync(chemin, "utf8").matchAll(/process\.env\.([A-Z][A-Z0-9_]*)/g)) {
            if (!FOURNIES_PAR_LA_PLATEFORME.has(nom)) lues.add(nom);
          }
        }
      }
    };
    parcourir(path.join(RACINE, "src"));

    expect([...lues].filter((nom) => !declarees.includes(nom))).toEqual([]);
  });
});

describe("valeurs métier citées dans la documentation", () => {
  const nombre = (valeur: number) => valeur.toLocaleString("fr-FR");

  it("seuils, niveaux et statuts des relances", () => {
    const metier = lire("metier/relances.md");
    const guide = lire("guide/relances-et-reponses.md");

    for (const niveau of [1, 2, 3] as const) {
      expect(metier).toContain(`J+${SEUILS_RELANCE[niveau]}`);
      expect(metier).toContain(LIBELLES_NIVEAU[niveau]);
      expect(guide).toContain(`${SEUILS_RELANCE[niveau]} jours après`);
    }
    expect(metier).toContain(`**${DELAI_MIN_ENTRE_RELANCES} jours**`);
    for (const { libelle } of Object.values(LIBELLES_STATUT_RELANCE)) {
      expect(metier).toContain(libelle);
    }
  });

  it("catégories des réponses, pauses et notifications", () => {
    const metier = lire("metier/reponses-clients.md");
    const guide = lire("guide/relances-et-reponses.md");
    const AUJOURDHUI = "2026-01-10";
    const lignes = lignesDeTableau(metier);

    for (const [categorie, { libelle }] of Object.entries(LIBELLES_CATEGORIE)) {
      const ligne = lignes.find((cellules) => cellules[0] === libelle);
      expect(ligne, `catégorie « ${libelle} » absente du tableau`).toBeDefined();

      const action = actionPourCategorie({ categorie: categorie as Categorie, date_promise: null }, AUJOURDHUI);
      expect(ligne![2], `notification de « ${libelle} »`).toBe(action.alerter ? "Oui" : "Non");
      if (action.arreter) expect(ligne![1]).toContain("arrêtées");
    }

    const promesseDatee = actionPourCategorie(
      { categorie: "promesse_paiement", date_promise: "2026-01-20" },
      AUJOURDHUI
    );
    const promesseSansDate = actionPourCategorie({ categorie: "promesse_paiement", date_promise: null }, AUJOURDHUI);
    const dejaPaye = actionPourCategorie({ categorie: "deja_paye", date_promise: null }, AUJOURDHUI);

    expect(metier).toContain(`date promise + ${joursEntre("2026-01-20", promesseDatee.pauseJusquau!)} jours`);
    expect(metier).toContain(`pause de ${joursEntre(AUJOURDHUI, promesseSansDate.pauseJusquau!)} jours`);
    expect(metier).toContain(`pause ${joursEntre(AUJOURDHUI, dejaPaye.pauseJusquau!)} jours`);
    expect(guide).toContain(`pause ${joursEntre(AUJOURDHUI, dejaPaye.pauseJusquau!)} jours`);
  });

  it("factures, devis, numérotation et échéance par défaut", () => {
    const metier = lire("metier/factures-et-devis.md");
    const lignes = lignesDeTableau(metier).map((cellules) => cellules[0]);

    for (const { libelle } of Object.values(LIBELLES_STATUT)) expect(lignes).toContain(libelle);
    for (const { libelle } of Object.values(STATUTS_DEVIS)) expect(lignes).toContain(libelle);

    expect(metier).toContain(`\`${numeroSuivant("facture", 2026, [])}\``);
    expect(metier).toContain(`\`${numeroSuivant("devis", 2026, [])}\``);
    expect(metier).toContain(`\`${numeroRecuSuivant(2026, null)}\``);
    expect(metier).toContain(`au plus ${LIGNES_MAX}`);
    expect(metier).toContain(`${DELAI_PAIEMENT_PAR_DEFAUT} jours après l'émission`);
    expect(lire("guide/factures-et-devis.md")).toContain(`${DELAI_PAIEMENT_PAR_DEFAUT} jours`);
  });

  it("paiements, dépenses, parité et taux de cotisations", () => {
    const metier = lire("metier/paiements-et-tableau-de-bord.md");
    const taux = `${nombre(PARAMETRES_PAR_DEFAUT.taux_cotisations * 100)} %`;

    expect(metier).toContain(`1 € = ${nombre(FCFA_PAR_EURO)} FCFA`);
    expect(metier).toContain(taux);
    expect(lire("guide/index.md")).toContain(taux);
    for (const mode of Object.values(MODES_PAIEMENT)) expect(metier).toContain(mode);
    for (const categorie of Object.values(CATEGORIES_DEPENSE)) expect(metier).toContain(categorie);
  });

  it("durée de validité du lien Telegram", () => {
    const minutes = Number(/valable (\d+) minutes/.exec(lire("metier/notifications.md"))![1]);
    const JETON = "jeton-d-essai";
    const COMPTE = "3f2b8c1e-9a4d-4e7b-b1c2-0d5e6f7a8b9c";
    const depart = new Date("2026-01-10T08:00:00Z");
    const code = creerCodeLiaison(COMPTE, JETON, depart);
    const apres = (m: number) => new Date(depart.getTime() + m * 60_000);

    expect(lireCodeLiaison(code, JETON, apres(minutes - 1))).toBe(COMPTE);
    expect(lireCodeLiaison(code, JETON, apres(minutes + 1))).toBeNull();
    expect(lire("guide/telegram.md")).toContain(`valable ${minutes} minutes`);
  });
});
