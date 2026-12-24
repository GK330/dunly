import { describe, expect, it } from "vitest";
import { normaliserExtraction } from "@/lib/extraction";
import { aujourdhuiParis, joursDeRetard, statutAffiche } from "@/lib/facture";
import { enFcfa } from "@/lib/depenses";
import {
  bilanAnnuel,
  calculerIndicateurs,
  depensesParCategorie,
  historiqueMensuel,
  repartitionParPaiement,
} from "@/lib/tableau-de-bord";
import { analyserMontant, estDateISO } from "@/lib/validation";

describe("analyserMontant", () => {
  it.each([
    ["1234.5", 1234.5],
    ["1 234,56 €", 1234.56],
    ["1 250 000 FCFA", 1250000],
    ["250000 F CFA", 250000],
    ["1.234,56", 1234.56],
    ["1,234.56", 1234.56],
    [99.999, 100],
    ["douze", null],
    ["12,345", null],
    ["", null],
  ])("%s → %s", (entree, attendu) => {
    expect(analyserMontant(entree)).toBe(attendu);
  });
});

describe("estDateISO", () => {
  it("refuse les dates impossibles ou mal formées", () => {
    expect(estDateISO("2026-02-28")).toBe(true);
    expect(estDateISO("2026-02-30")).toBe(false);
    expect(estDateISO("16/10/2026")).toBe(false);
    expect(estDateISO("1999-12-31")).toBe(false);
  });
});

describe("en retard : calculé, jamais stocké", () => {
  const facture = { brouillon: false, statut: "en_attente" as const, echeance: "2026-10-10" };

  it("en retard le lendemain de l'échéance", () => {
    expect(statutAffiche(facture, "2026-10-10")).toBe("en_attente");
    expect(statutAffiche(facture, "2026-10-11")).toBe("en_retard");
    expect(joursDeRetard(facture, "2026-10-16")).toBe(6);
  });

  it("une facture payée n'est jamais en retard", () => {
    expect(statutAffiche({ ...facture, statut: "payee" }, "2026-12-01")).toBe("payee");
  });

  it("la date du jour est celle de Paris", () => {
    expect(aujourdhuiParis(new Date("2026-10-31T23:30:00Z"))).toBe("2026-11-01");
  });
});

describe("calculerIndicateurs", () => {
  const base = { brouillon: false, echeance: "2026-11-30" };

  it("compte les paiements du mois et ce qui reste dû sur chaque facture", () => {
    const indicateurs = calculerIndicateurs(
      [
        { ...base, id: "a", montant_ttc: 1000.1, statut: "payee" },
        { ...base, id: "b", montant_ttc: 300, statut: "payee" },
        { ...base, id: "c", montant_ttc: 250, statut: "en_attente" },
        { ...base, id: "d", montant_ttc: 120.55, statut: "en_attente", echeance: "2026-10-01" },
        { ...base, id: "e", montant_ttc: 999, statut: "en_attente", brouillon: true },
      ],
      [
        { facture_id: "a", montant: 1000.1, paye_le: "2026-10-05" },
        // Payée le mois précédent : hors de l'encaissé du mois
        { facture_id: "b", montant: 300, paye_le: "2026-09-15" },
        // Acomptes : encaissés ce mois-ci, et déduits de ce qui reste dû
        { facture_id: "c", montant: 100, paye_le: "2026-10-10" },
        { facture_id: "d", montant: 20.55, paye_le: "2026-10-12" },
      ],
      [
        { categorie: "site", montant: 200, payee_le: "2026-10-03" },
        { categorie: "prestataire", montant: 100.65, payee_le: "2026-10-09" },
        // Versement personnel : hors dépenses de l'entreprise
        { categorie: "versement", montant: 300, payee_le: "2026-10-14" },
        // Mois précédent : ignoré
        { categorie: "materiel", montant: 999, payee_le: "2026-09-30" },
      ],
      0.246,
      "2026-10-16"
    );

    expect(indicateurs.encaisseCeMois).toBe(1120.65);
    expect(indicateurs.depensesCeMois).toBe(300.65);
    expect(indicateurs.dejaVerse).toBe(300);
    expect(indicateurs.resteATeVerser).toBe(244.32);
    expect(indicateurs.nombrePaiementsCeMois).toBe(3);
    expect(indicateurs.enAttente).toBe(150);
    expect(indicateurs.enRetard).toBe(100);
    expect(indicateurs.aMettreDeCote).toBe(275.68);
    expect(indicateurs.tuPeuxTeVerser).toBe(544.32);
    expect(indicateurs.nombreEnRetard).toBe(1);
  });

  it("facture en plusieurs fois : seule l'échéance passée compte en retard", () => {
    const indicateurs = calculerIndicateurs(
      [
        {
          ...base,
          id: "f",
          montant_ttc: 56250,
          statut: "en_attente",
          echeance: "2026-12-15",
          echeancier: [
            { date: "2026-12-15", montant: 28000 },
            { date: "2026-12-25", montant: 28250 },
          ],
        },
      ],
      [{ facture_id: "f", montant: 10000, paye_le: "2026-12-10" }],
      [],
      0,
      "2026-12-20"
    );

    expect(indicateurs.enRetard).toBe(18000);
    expect(indicateurs.enAttente).toBe(28250);
    expect(indicateurs.nombreEnRetard).toBe(1);
    expect(indicateurs.nombreEnAttente).toBe(1);
  });
});

describe("normaliserExtraction", () => {
  const reponse = {
    client_nom: "Boulangerie Martin",
    client_email: "compta@boulangerie-martin.fr",
    numero: "2026-042",
    montant_ttc: "1 200,00",
    emise_le: "2026-09-01",
    echeance: "",
  };

  it("valide les champs et déduit une échéance à 30 jours si elle manque", () => {
    const extraction = normaliserExtraction(reponse);
    expect(extraction).toMatchObject({
      montant_ttc: 1200,
      echeance: "2026-10-01",
      echeance_deduite: true,
      champs_a_verifier: [],
    });
  });

  it("écarte les valeurs invalides proposées par l'IA et les signale", () => {
    const extraction = normaliserExtraction({
      ...reponse,
      client_email: "pas-une-adresse",
      montant_ttc: "-50",
      echeance: "2026-08-01",
    });

    expect(extraction.client_email).toBeNull();
    expect(extraction.montant_ttc).toBeNull();
    expect(extraction.champs_a_verifier).toEqual(
      expect.arrayContaining(["e-mail du client", "montant TTC", "échéance"])
    );
  });
});

describe("dépenses et historique", () => {
  const paiements = [
    { facture_id: "a", montant: 500000, paye_le: "2026-12-02" },
    { facture_id: "b", montant: 200000, paye_le: "2026-10-20" },
    { facture_id: "c", montant: 90000, paye_le: "2025-12-31" },
  ];
  const depenses = [
    { categorie: "prestataire" as const, montant: 150000, payee_le: "2026-12-05" },
    { categorie: "site" as const, montant: 10000, payee_le: "2026-10-01" },
    { categorie: "prestataire" as const, montant: 40000, payee_le: "2026-01-15" },
    { categorie: "versement" as const, montant: 100000, payee_le: "2026-12-06" },
    { categorie: "materiel" as const, montant: 70000, payee_le: "2025-11-11" },
  ];

  it("range encaissements et dépenses dans les six derniers mois, année précédente comprise", () => {
    const historique = historiqueMensuel(paiements, depenses, "2026-02-10");

    expect(historique.map((m) => m.mois)).toEqual([
      "2025-09", "2025-10", "2025-11", "2025-12", "2026-01", "2026-02",
    ]);
    expect(historique[2]).toEqual({ mois: "2025-11", encaisse: 0, depenses: 70000 });
    expect(historique[3]).toEqual({ mois: "2025-12", encaisse: 90000, depenses: 0 });
  });

  it("fait le bilan de l'année sans compter les versements dans les dépenses", () => {
    expect(bilanAnnuel(paiements, depenses, "2026-12-09")).toEqual({
      chiffreAffaires: 700000,
      depenses: 200000,
      resultat: 500000,
      verse: 100000,
    });
  });

  it("classe les dépenses de l'année par catégorie, de la plus lourde à la plus légère", () => {
    expect(depensesParCategorie(depenses, "2026-12-09")).toEqual([
      { categorie: "prestataire", montant: 190000 },
      { categorie: "site", montant: 10000 },
    ]);
  });

  it("enregistre en francs CFA une dépense payée en euros", () => {
    expect(enFcfa(100, "eur")).toBe(65596);
    expect(enFcfa(25000, "fcfa")).toBe(25000);
  });
});

describe("répartition par paiement", () => {
  const paiements = [
    { facture_id: "a", montant: 200000, paye_le: "2026-12-03" },
    { facture_id: "b", montant: 100000, paye_le: "2026-12-10" },
    { facture_id: "c", montant: 50000, paye_le: "2026-11-28" },
  ];

  it("partage chaque paiement du mois entre l'entreprise et l'indépendant", () => {
    expect(repartitionParPaiement(paiements, 0.246, "2026-12-15")).toEqual([
      { facture_id: "b", paye_le: "2026-12-10", montant: 100000, pourEntreprise: 24600, pourToi: 75400 },
      { facture_id: "a", paye_le: "2026-12-03", montant: 200000, pourEntreprise: 49200, pourToi: 150800 },
    ]);
  });

  it("le total mis de côté est la somme des parts de chaque paiement", () => {
    const indicateurs = calculerIndicateurs([], paiements, [], 0.246, "2026-12-15");

    expect(indicateurs.aMettreDeCote).toBe(73800);
    expect(indicateurs.tuPeuxTeVerser).toBe(226200);
  });

  it("une facture entièrement réglée ne compte plus, même si son statut n'a pas suivi", () => {
    const indicateurs = calculerIndicateurs(
      [{ id: "a", montant_ttc: 200000, statut: "en_attente", brouillon: false, echeance: "2026-12-01" }],
      paiements,
      [],
      0.246,
      "2026-12-15"
    );

    expect(indicateurs.nombreEnRetard).toBe(0);
    expect(indicateurs.enRetard).toBe(0);
  });
});