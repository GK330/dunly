import { describe, expect, it } from "vitest";
import {
  enregistrerPaiement,
  ErreurIntrouvable,
  supprimerPaiement,
  type DepotPaiements,
  type FacturePayable,
  type SaisiePaiement,
} from "@/lib/cas-usage/paiements";
import { ErreurValidation } from "@/lib/validation";

type PaiementStocke = { id: string; factureId: string; montant: number };
type RelanceStockee = { factureId: string; statut: string };

// Dépôt en mémoire : il se comporte comme la base, sans réseau
function creerMonde(depart: {
  factures?: (FacturePayable & { payee_le?: string | null })[];
  paiements?: PaiementStocke[];
  relances?: RelanceStockee[];
}) {
  const factures = (depart.factures ?? []).map((f) => ({ payee_le: null, ...f }));
  const paiements = [...(depart.paiements ?? [])];
  const relances = [...(depart.relances ?? [])];
  const relancesPreparees: string[] = [];
  const echeancesChangees: string[] = [];

  const depot: DepotPaiements = {
    async trouverFacture(id) {
      return factures.find((f) => f.id === id) ?? null;
    },
    async montantsRegles(factureId) {
      return paiements.filter((p) => p.factureId === factureId);
    },
    async ajouterPaiement(saisie) {
      paiements.push({ id: `p${paiements.length + 1}`, factureId: saisie.factureId, montant: saisie.montant });
    },
    async supprimerPaiement(factureId, paiementId) {
      const rang = paiements.findIndex((p) => p.id === paiementId && p.factureId === factureId);
      if (rang === -1) return false;
      paiements.splice(rang, 1);
      return true;
    },
    async marquerFacturePayee(id, payeeLe) {
      const facture = factures.find((f) => f.id === id)!;
      facture.statut = "payee";
      facture.payee_le = payeeLe;
    },
    async rouvrirFacture(id) {
      const facture = factures.find((f) => f.id === id);
      if (facture?.statut === "payee") {
        facture.statut = "en_attente";
        facture.payee_le = null;
      }
    },
    async changerEcheance(id, echeance) {
      factures.find((f) => f.id === id)!.echeance = echeance;
      echeancesChangees.push(echeance);
    },
    async annulerRelancesEnAttente(factureId) {
      for (const relance of relances) {
        if (relance.factureId === factureId && ["brouillon", "validee"].includes(relance.statut)) {
          relance.statut = "annulee";
        }
      }
    },
  };

  return {
    factures,
    paiements,
    relances,
    relancesPreparees,
    echeancesChangees,
    deps: {
      depot,
      aujourdhui: "2026-12-15",
      maintenant: "2026-12-15T10:00:00.000Z",
      preparerRelance: (factureId: string) => void relancesPreparees.push(factureId),
    },
  };
}

const FACTURE: FacturePayable = { id: "f1", montant_ttc: 100000, statut: "en_attente", brouillon: false };

function saisie(montant: number, payeLe = "2026-12-15"): SaisiePaiement {
  return { factureId: "f1", montant, payeLe, modePaiement: "virement" };
}

describe("enregistrer un paiement", () => {
  it("enregistre un paiement partiel et laisse la facture en attente", async () => {
    const monde = creerMonde({ factures: [{ ...FACTURE }] });

    const resultat = await enregistrerPaiement(saisie(40000), monde.deps);

    expect(resultat).toEqual({ soldee: false, reste: 60000 });
    expect(monde.paiements).toHaveLength(1);
    expect(monde.factures[0].statut).toBe("en_attente");
  });

  it("solde la facture quand le montant couvre exactement le reste", async () => {
    const monde = creerMonde({
      factures: [{ ...FACTURE }],
      paiements: [{ id: "p1", factureId: "f1", montant: 60000 }],
    });

    const resultat = await enregistrerPaiement(saisie(40000), monde.deps);

    expect(resultat).toEqual({ soldee: true, reste: 0 });
    expect(monde.factures[0].statut).toBe("payee");
    expect(monde.factures[0].payee_le).toBe("2026-12-15T10:00:00.000Z");
  });

  it("refuse un montant supérieur au reste à payer, sans rien enregistrer", async () => {
    const monde = creerMonde({
      factures: [{ ...FACTURE }],
      paiements: [{ id: "p1", factureId: "f1", montant: 60000 }],
    });

    await expect(enregistrerPaiement(saisie(50000), monde.deps)).rejects.toThrow(
      /dépasse le reste à payer/
    );
    expect(monde.paiements).toHaveLength(1);
    expect(monde.factures[0].statut).toBe("en_attente");
  });

  it("refuse une date de paiement dans le futur", async () => {
    const monde = creerMonde({ factures: [{ ...FACTURE }] });

    await expect(enregistrerPaiement(saisie(1000, "2026-12-16"), monde.deps)).rejects.toThrow(
      ErreurValidation
    );
    expect(monde.paiements).toHaveLength(0);
  });

  it("accepte une date de paiement égale à aujourd'hui ou passée", async () => {
    const monde = creerMonde({ factures: [{ ...FACTURE }] });

    await enregistrerPaiement(saisie(1000, "2026-12-15"), monde.deps);
    await enregistrerPaiement(saisie(1000, "2026-11-01"), monde.deps);

    expect(monde.paiements).toHaveLength(2);
  });

  it("refuse un paiement sur une facture encore en brouillon", async () => {
    const monde = creerMonde({ factures: [{ ...FACTURE, brouillon: true }] });

    await expect(enregistrerPaiement(saisie(1000), monde.deps)).rejects.toThrow(/Validez d'abord/);
    expect(monde.paiements).toHaveLength(0);
  });

  it("refuse un paiement sur une facture déjà entièrement réglée", async () => {
    const monde = creerMonde({
      factures: [{ ...FACTURE }],
      paiements: [{ id: "p1", factureId: "f1", montant: 100000 }],
    });

    await expect(enregistrerPaiement(saisie(1), monde.deps)).rejects.toThrow(/déjà entièrement réglée/);
  });

  it("refuse un paiement sur une facture au statut payée, même sans paiement enregistré", async () => {
    const monde = creerMonde({ factures: [{ ...FACTURE, statut: "payee" }] });

    await expect(enregistrerPaiement(saisie(1000), monde.deps)).rejects.toThrow(/déjà entièrement réglée/);
  });

  it("signale une facture introuvable", async () => {
    const monde = creerMonde({});

    await expect(enregistrerPaiement(saisie(1000), monde.deps)).rejects.toThrow(ErreurIntrouvable);
  });

  it("ne compte pas les paiements des autres factures", async () => {
    const monde = creerMonde({
      factures: [{ ...FACTURE }],
      paiements: [{ id: "p1", factureId: "autre", montant: 90000 }],
    });

    const resultat = await enregistrerPaiement(saisie(100000), monde.deps);

    expect(resultat.soldee).toBe(true);
  });

  it("annule les relances en attente et en prépare une nouvelle s'il reste un solde", async () => {
    const monde = creerMonde({
      factures: [{ ...FACTURE }],
      relances: [
        { factureId: "f1", statut: "brouillon" },
        { factureId: "f1", statut: "validee" },
        { factureId: "f1", statut: "envoyee" },
        { factureId: "autre", statut: "brouillon" },
      ],
    });

    await enregistrerPaiement(saisie(40000), monde.deps);

    expect(monde.relances.map((r) => r.statut)).toEqual(["annulee", "annulee", "envoyee", "brouillon"]);
    expect(monde.relancesPreparees).toEqual(["f1"]);
  });

  it("ne prépare aucune relance quand la facture est soldée", async () => {
    const monde = creerMonde({
      factures: [{ ...FACTURE }],
      relances: [{ factureId: "f1", statut: "validee" }],
    });

    await enregistrerPaiement(saisie(100000), monde.deps);

    expect(monde.relances[0].statut).toBe("annulee");
    expect(monde.relancesPreparees).toEqual([]);
  });

  it("calcule le reste sans erreur d'arrondi sur des montants à virgule", async () => {
    const monde = creerMonde({
      factures: [{ ...FACTURE, montant_ttc: 0.3 }],
      paiements: [{ id: "p1", factureId: "f1", montant: 0.1 }],
    });

    const resultat = await enregistrerPaiement(saisie(0.2), monde.deps);

    expect(resultat.soldee).toBe(true);
  });
});

describe("supprimer un paiement", () => {
  it("supprime le paiement, rouvre la facture et relance la préparation", async () => {
    const monde = creerMonde({
      factures: [{ ...FACTURE, statut: "payee", payee_le: "2026-12-01T00:00:00.000Z" }],
      paiements: [{ id: "p1", factureId: "f1", montant: 100000 }],
    });

    await supprimerPaiement({ factureId: "f1", paiementId: "p1" }, monde.deps);

    expect(monde.paiements).toHaveLength(0);
    expect(monde.factures[0].statut).toBe("en_attente");
    expect(monde.factures[0].payee_le).toBeNull();
    expect(monde.relancesPreparees).toEqual(["f1"]);
  });

  it("refuse de supprimer un paiement qui appartient à une autre facture", async () => {
    const monde = creerMonde({
      factures: [{ ...FACTURE }],
      paiements: [{ id: "p1", factureId: "autre", montant: 5000 }],
    });

    await expect(supprimerPaiement({ factureId: "f1", paiementId: "p1" }, monde.deps)).rejects.toThrow(
      ErreurIntrouvable
    );
    expect(monde.paiements).toHaveLength(1);
    expect(monde.relancesPreparees).toEqual([]);
  });
});

describe("facture payée en plusieurs fois", () => {
  // 56 250 FCFA : 28 000 le 15 décembre, 28 250 le 25 décembre
  const EN_DEUX_FOIS: FacturePayable = {
    id: "f1",
    montant_ttc: 56250,
    statut: "en_attente",
    brouillon: false,
    echeance: "2026-12-15",
    echeancier: [
      { date: "2026-12-15", montant: 28000 },
      { date: "2026-12-25", montant: 28250 },
    ],
  };

  it("la première échéance réglée, l'échéance en cours passe à la suivante", async () => {
    const monde = creerMonde({ factures: [{ ...EN_DEUX_FOIS }] });

    await enregistrerPaiement(saisie(28000), monde.deps);

    expect(monde.factures[0].echeance).toBe("2026-12-25");
    expect(monde.echeancesChangees).toEqual(["2026-12-25"]);
    // La relance est préparée après le changement d'échéance : elle voit la nouvelle date
    expect(monde.relancesPreparees).toEqual(["f1"]);
  });

  it("un paiement partiel de l'échéance ne change pas l'échéance en cours", async () => {
    const monde = creerMonde({ factures: [{ ...EN_DEUX_FOIS }] });

    await enregistrerPaiement(saisie(20000), monde.deps);

    expect(monde.factures[0].echeance).toBe("2026-12-15");
    expect(monde.echeancesChangees).toEqual([]);
  });

  it("supprimer le paiement ramène l'échéance en cours à la précédente", async () => {
    const monde = creerMonde({
      factures: [{ ...EN_DEUX_FOIS, echeance: "2026-12-25" }],
      paiements: [{ id: "p1", factureId: "f1", montant: 28000 }],
    });

    await supprimerPaiement({ factureId: "f1", paiementId: "p1" }, monde.deps);

    expect(monde.factures[0].echeance).toBe("2026-12-15");
  });

  it("une facture payée en une fois garde son échéance", async () => {
    const monde = creerMonde({ factures: [{ ...FACTURE, echeance: "2026-12-01" }] });

    await enregistrerPaiement(saisie(40000), monde.deps);

    expect(monde.echeancesChangees).toEqual([]);
  });
});
