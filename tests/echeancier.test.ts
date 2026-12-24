import { describe, expect, it } from "vitest";
import {
  dateEcheanceCourante,
  echeanceEnCours,
  etatEcheancier,
  lireEcheancierSaisi,
  lireEcheancierStocke,
  montantExigible,
  repartirEnPartsEgales,
} from "@/lib/echeancier";

// Le cas réel : 56 250 FCFA payés en deux fois, le 15 et le 25 décembre
const DEUX_FOIS = [
  { date: "2026-12-15", montant: 28000 },
  { date: "2026-12-25", montant: 28250 },
];

describe("saisie de l'échéancier", () => {
  it("absent ou vide : la facture se paie en une fois", () => {
    expect(lireEcheancierSaisi(undefined, 56250, "2026-12-08")).toBeNull();
    expect(lireEcheancierSaisi([], 56250, "2026-12-08")).toBeNull();
  });

  it("accepte des montants saisis en texte", () => {
    const tranches = lireEcheancierSaisi(
      [
        { date: "2026-12-15", montant: "28 000" },
        { date: "2026-12-25", montant: "28250" },
      ],
      56250,
      "2026-12-08"
    );

    expect(tranches).toEqual(DEUX_FOIS);
  });

  it("refuse une somme différente du montant TTC", () => {
    expect(() => lireEcheancierSaisi(DEUX_FOIS, 60000, "2026-12-08")).toThrow(/somme des échéances/);
  });

  it("refuse des dates dans le désordre ou en double", () => {
    expect(() => lireEcheancierSaisi([...DEUX_FOIS].reverse(), 56250, "2026-12-08")).toThrow(/se suivre/);
    expect(() =>
      lireEcheancierSaisi(
        [
          { date: "2026-12-15", montant: 28000 },
          { date: "2026-12-15", montant: 28250 },
        ],
        56250,
        "2026-12-08"
      )
    ).toThrow(/se suivre/);
  });

  it("refuse une première échéance avant l'émission", () => {
    expect(() => lireEcheancierSaisi(DEUX_FOIS, 56250, "2026-12-20")).toThrow(/date d'émission/);
  });

  it("refuse une seule échéance, ou plus de 12", () => {
    expect(() => lireEcheancierSaisi([DEUX_FOIS[0]], 28000, "2026-12-08")).toThrow(/de 2 à 12/);
    const treize = Array.from({ length: 13 }, (_, i) => ({
      date: `2027-${String((i % 12) + 1).padStart(2, "0")}-${String(Math.floor(i / 12) + 1).padStart(2, "0")}`,
      montant: 1000,
    }));
    expect(() => lireEcheancierSaisi(treize, 13000, "2026-12-08")).toThrow(/de 2 à 12/);
  });

  it("refuse un montant nul ou une date invalide", () => {
    expect(() =>
      lireEcheancierSaisi([{ date: "2026-12-15", montant: 0 }, DEUX_FOIS[1]], 28250, "2026-12-08")
    ).toThrow(/échéance 1/);
    expect(() =>
      lireEcheancierSaisi([DEUX_FOIS[0], { date: "2026-02-31", montant: 28250 }], 56250, "2026-12-08")
    ).toThrow(/échéance 2/);
  });
});

describe("échéancier stocké", () => {
  it("relit un échéancier valide et ignore le reste", () => {
    expect(lireEcheancierStocke(DEUX_FOIS)).toEqual(DEUX_FOIS);
    expect(lireEcheancierStocke(null)).toBeNull();
    expect(lireEcheancierStocke([DEUX_FOIS[0]])).toBeNull();
    expect(lireEcheancierStocke([{ date: "x", montant: 1 }, DEUX_FOIS[1]])).toBeNull();
  });
});

describe("parts égales", () => {
  it("répartit en francs entiers, le reste sur la dernière échéance", () => {
    expect(repartirEnPartsEgales(56250, 2)).toEqual([28125, 28125]);
    expect(repartirEnPartsEgales(100000, 3)).toEqual([33333, 33333, 33334]);
  });

  it("la somme des parts est toujours le montant", () => {
    for (const [montant, nombre] of [[56251, 2], [999999, 7], [1200.5, 3]] as const) {
      const parts = repartirEnPartsEgales(montant, nombre);
      expect(Math.round(parts.reduce((a, b) => a + b, 0) * 100)).toBe(Math.round(montant * 100));
    }
  });
});

describe("échéance en cours", () => {
  it("rien de payé : la première échéance", () => {
    expect(echeanceEnCours(DEUX_FOIS, 0)).toMatchObject({ rang: 1, date: "2026-12-15", couvert: 0 });
  });

  it("première échéance payée : on passe à la seconde", () => {
    expect(dateEcheanceCourante(DEUX_FOIS, 28000)).toBe("2026-12-25");
  });

  it("première échéance payée en partie : elle reste en cours", () => {
    expect(echeanceEnCours(DEUX_FOIS, 20000)).toMatchObject({ rang: 1, couvert: 20000 });
  });

  it("tout réglé : plus d'échéance en cours, la date est la dernière", () => {
    expect(echeanceEnCours(DEUX_FOIS, 56250)).toBeNull();
    expect(dateEcheanceCourante(DEUX_FOIS, 56250)).toBe("2026-12-25");
  });

  it("état de chaque échéance", () => {
    expect(etatEcheancier(DEUX_FOIS, 30000).map((t) => [t.statut, t.couvert])).toEqual([
      ["payee", 28000],
      ["en_cours", 2000],
    ]);
  });
});

describe("montant exigible", () => {
  it("à la date d'une échéance : ce qui est arrivé à échéance, moins ce qui est réglé", () => {
    expect(montantExigible(DEUX_FOIS, 0, "2026-12-15")).toBe(28000);
    expect(montantExigible(DEUX_FOIS, 28000, "2026-12-25")).toBe(28250);
    expect(montantExigible(DEUX_FOIS, 10000, "2026-12-20")).toBe(18000);
  });

  it("avant la première échéance, ou tout réglé : rien", () => {
    expect(montantExigible(DEUX_FOIS, 0, "2026-12-10")).toBe(0);
    expect(montantExigible(DEUX_FOIS, 56250, "2026-12-31")).toBe(0);
  });
});
