import { afterEach, describe, expect, it, vi } from "vitest";
import {
  envoyerRappels,
  type DepotRappels,
  type FactureARappeler,
} from "@/lib/cas-usage/rappels-echeance";
import type { Email } from "@/lib/email";
import { PARAMETRES_PAR_DEFAUT, type Parametres } from "@/lib/parametres";

const AUJOURDHUI = "2026-12-15";
const DEMAIN = "2026-12-16";

type FactureStockee = FactureARappeler & { statut: string; brouillon: boolean };

function facture(surcharge: Partial<FactureStockee> = {}): FactureStockee {
  return {
    id: "f1",
    user_id: "u1",
    numero: "FAC-2026-001",
    objet: "Site vitrine",
    montant_ttc: 100000,
    echeance: DEMAIN,
    fichier_chemin: "u1/facture.pdf",
    rappel_echeance_envoye_le: null,
    clients: { nom: "Client Test", email: "client@exemple.com" },
    statut: "en_attente",
    brouillon: false,
    ...surcharge,
  };
}

// Dépôt en mémoire : il applique les mêmes filtres que la requête réelle
function creerMonde(depart: {
  factures: FactureStockee[];
  parametres?: Partial<Parametres>;
  paiements?: { factureId: string; montant: number }[];
  envoiEnEchec?: boolean;
  fichierIllisible?: boolean;
}) {
  const factures = depart.factures;
  const envoyes: Email[] = [];
  const parametres = { ...PARAMETRES_PAR_DEFAUT, nom_affiche: "KODE", rappel_veille: true, ...depart.parametres };

  const depot: DepotRappels = {
    async facturesARappeler(filtre, echeances) {
      return factures.filter(
        (f) =>
          f.statut === "en_attente" &&
          !f.brouillon &&
          (filtre.factureId
            ? f.id === filtre.factureId
            : f.rappel_echeance_envoye_le === null && echeances.includes(f.echeance)) &&
          (!filtre.userId || f.user_id === filtre.userId)
      );
    },
    async parametres() {
      return parametres;
    },
    async montantsRegles(factureId) {
      return (depart.paiements ?? []).filter((p) => p.factureId === factureId);
    },
    async reserver(factureId, { maintenant, seulementSiJamaisEnvoye }) {
      const f = factures.find((x) => x.id === factureId)!;
      if (seulementSiJamaisEnvoye && f.rappel_echeance_envoye_le !== null) return false;
      f.rappel_echeance_envoye_le = maintenant;
      return true;
    },
    async restaurer(factureId, precedent) {
      factures.find((x) => x.id === factureId)!.rappel_echeance_envoye_le = precedent;
    },
    async telecharger(_bucket, chemin) {
      if (depart.fichierIllisible) throw new Error(`Fichier illisible (${chemin})`);
      return Buffer.from(chemin);
    },
  };

  return {
    factures,
    envoyes,
    deps: {
      depot,
      envoyerEmail: async (email: Email) => {
        if (depart.envoiEnEchec) throw new Error("SMTP en panne");
        envoyes.push(email);
      },
      aujourdhui: AUJOURDHUI,
      maintenant: () => "2026-12-15T08:00:00.000Z",
    },
  };
}

afterEach(() => vi.restoreAllMocks());

describe("rappels d'échéance automatiques", () => {
  it("envoie le rappel la veille de l'échéance, avec la facture en pièce jointe", async () => {
    const monde = creerMonde({ factures: [facture()] });

    const resultat = await envoyerRappels({}, monde.deps);

    expect(resultat).toMatchObject({ envoyes: 1, erreurs: 0 });
    expect(monde.envoyes[0].destinataire).toBe("client@exemple.com");
    expect(monde.envoyes[0].piecesJointes?.map((p) => p.type)).toEqual(["application/pdf"]);
    expect(monde.factures[0].rappel_echeance_envoye_le).toBe("2026-12-15T08:00:00.000Z");
  });

  it("envoie encore le rappel le jour même de l'échéance", async () => {
    const monde = creerMonde({ factures: [facture({ echeance: AUJOURDHUI })] });

    expect((await envoyerRappels({}, monde.deps)).envoyes).toBe(1);
  });

  it("n'envoie rien pour une échéance plus lointaine ou déjà passée", async () => {
    const monde = creerMonde({
      factures: [facture({ id: "f1", echeance: "2026-12-17" }), facture({ id: "f2", echeance: "2026-12-14" })],
    });

    expect((await envoyerRappels({}, monde.deps)).envoyes).toBe(0);
    expect(monde.envoyes).toHaveLength(0);
  });

  it("n'envoie jamais deux fois le rappel automatique d'une même facture", async () => {
    const monde = creerMonde({ factures: [facture()] });

    await envoyerRappels({}, monde.deps);
    await envoyerRappels({}, monde.deps);

    expect(monde.envoyes).toHaveLength(1);
  });

  it("n'envoie rien si l'utilisateur n'a pas activé le rappel", async () => {
    const monde = creerMonde({ factures: [facture()], parametres: { rappel_veille: false } });

    expect((await envoyerRappels({}, monde.deps)).envoyes).toBe(0);
    expect(monde.factures[0].rappel_echeance_envoye_le).toBeNull();
  });

  it("ignore les brouillons et les factures payées", async () => {
    const monde = creerMonde({
      factures: [facture({ id: "f1", brouillon: true }), facture({ id: "f2", statut: "payee" })],
    });

    expect((await envoyerRappels({}, monde.deps)).envoyes).toBe(0);
  });

  it("n'envoie rien pour une facture entièrement réglée restée en attente", async () => {
    const monde = creerMonde({ factures: [facture()], paiements: [{ factureId: "f1", montant: 100000 }] });

    const resultat = await envoyerRappels({}, monde.deps);

    expect(resultat.envoyes).toBe(0);
    expect(monde.factures[0].rappel_echeance_envoye_le).toBeNull();
  });

  it("n'envoie rien à un client sans adresse e-mail", async () => {
    const monde = creerMonde({ factures: [facture({ clients: { nom: "Sans mail", email: null } })] });

    const resultat = await envoyerRappels({}, monde.deps);

    expect(resultat).toMatchObject({ envoyes: 0, raison: "Ce client n'a pas d'adresse e-mail." });
  });

  it("ne rappelle que les factures de l'utilisateur demandé", async () => {
    const monde = creerMonde({
      factures: [facture({ id: "f1", user_id: "u1" }), facture({ id: "f2", user_id: "u2" })],
    });

    await envoyerRappels({ userId: "u1" }, monde.deps);

    expect(monde.envoyes).toHaveLength(1);
    expect(monde.factures[1].rappel_echeance_envoye_le).toBeNull();
  });

  it("joint le RIB quand il est enregistré dans les paramètres", async () => {
    const monde = creerMonde({
      factures: [facture()],
      parametres: { rib_chemin: "u1/rib/abc", rib_type: "image/png" },
    });

    await envoyerRappels({}, monde.deps);

    expect(monde.envoyes[0].piecesJointes?.map((p) => p.nom)).toEqual([
      expect.stringContaining("FAC-2026-001"),
      "RIB-KODE.png",
    ]);
  });

  it("indique le reste à payer quand un acompte a été versé", async () => {
    const monde = creerMonde({ factures: [facture()], paiements: [{ factureId: "f1", montant: 30000 }] });

    await envoyerRappels({}, monde.deps);

    expect(monde.envoyes[0].html).toMatch(/déjà réglé 30.000/);
    expect(monde.envoyes[0].html).toMatch(/il reste 70.000/);
  });

  it("libère la facture quand l'envoi échoue, pour que le rappel soit retenté", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const monde = creerMonde({ factures: [facture()], envoiEnEchec: true });

    const resultat = await envoyerRappels({}, monde.deps);

    expect(resultat).toMatchObject({ envoyes: 0, erreurs: 1 });
    expect(monde.factures[0].rappel_echeance_envoye_le).toBeNull();
  });

  it("n'envoie pas le rappel sans sa pièce jointe quand le fichier est illisible", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const monde = creerMonde({ factures: [facture()], fichierIllisible: true });

    const resultat = await envoyerRappels({}, monde.deps);

    expect(resultat.erreurs).toBe(1);
    expect(monde.envoyes).toHaveLength(0);
    expect(monde.factures[0].rappel_echeance_envoye_le).toBeNull();
  });

  it("continue avec les autres factures quand un envoi échoue", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const monde = creerMonde({ factures: [facture({ id: "f1" }), facture({ id: "f2" })] });
    let appels = 0;
    const envoyerEmail = async (email: Email) => {
      appels++;
      if (appels === 1) throw new Error("SMTP en panne");
      monde.envoyes.push(email);
    };

    const resultat = await envoyerRappels({}, { ...monde.deps, envoyerEmail });

    expect(resultat).toMatchObject({ envoyes: 1, erreurs: 1 });
  });
});

describe("rappel demandé à la main", () => {
  it("part quelle que soit la date d'échéance, même si le réglage est désactivé", async () => {
    const monde = creerMonde({
      factures: [facture({ echeance: "2027-01-31" })],
      parametres: { rappel_veille: false },
    });

    expect((await envoyerRappels({ factureId: "f1" }, monde.deps)).envoyes).toBe(1);
  });

  it("peut être renvoyé même si un rappel est déjà parti", async () => {
    const monde = creerMonde({
      factures: [facture({ rappel_echeance_envoye_le: "2026-12-01T00:00:00.000Z" })],
    });

    expect((await envoyerRappels({ factureId: "f1" }, monde.deps)).envoyes).toBe(1);
  });

  it("garde la date du rappel précédent quand le renvoi échoue", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const monde = creerMonde({
      factures: [facture({ rappel_echeance_envoye_le: "2026-12-01T00:00:00.000Z" })],
      envoiEnEchec: true,
    });

    await envoyerRappels({ factureId: "f1" }, monde.deps);

    expect(monde.factures[0].rappel_echeance_envoye_le).toBe("2026-12-01T00:00:00.000Z");
  });

  it("explique pourquoi rien ne part pour une facture payée ou en brouillon", async () => {
    const monde = creerMonde({ factures: [facture({ statut: "payee" })] });

    const resultat = await envoyerRappels({ factureId: "f1" }, monde.deps);

    expect(resultat).toEqual({
      envoyes: 0,
      erreurs: 0,
      raison: "Cette facture est déjà réglée ou n'est pas validée.",
    });
  });
});

describe("rappel d'une facture payée en plusieurs fois", () => {
  const ECHEANCIER = [
    { date: "2026-12-01", montant: 28000 },
    { date: DEMAIN, montant: 28250 },
  ];

  it("annonce l'échéance en cours et ce qu'il faut régler pour elle", async () => {
    const monde = creerMonde({
      factures: [facture({ montant_ttc: 56250, echeancier: ECHEANCIER })],
      paiements: [{ factureId: "f1", montant: 28000 }],
    });

    await envoyerRappels({}, monde.deps);

    const html = monde.envoyes[0].html;
    expect(html).toContain("l&#39;échéance 2 sur 2 de la facture FAC-2026-001");
    expect(html).toContain("28\u202f250 FCFA à régler");
    expect(html).toContain("dont 28\u202f000 FCFA déjà réglés");
  });
});
