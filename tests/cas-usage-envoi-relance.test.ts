import { afterEach, describe, expect, it, vi } from "vitest";
import { envoyerRelancePrete, type DepotEnvoiRelance } from "@/lib/cas-usage/envoi-relance";
import type { ContexteRelance, FactureRelancee, Relance } from "@/lib/contexte-relance";
import type { Email } from "@/lib/email";
import { PARAMETRES_PAR_DEFAUT, type Parametres } from "@/lib/parametres";
import { calculerReglement } from "@/lib/paiements";

const AUJOURDHUI = "2026-12-15";

function relance(surcharge: Partial<Relance> = {}): Relance {
  return {
    id: "r1",
    user_id: "u1",
    facture_id: "f1",
    niveau: 1,
    statut: "validee",
    prevue_le: AUJOURDHUI,
    contenu: "Votre facture {{numero}} de {{montant}} est en attente.",
    origine_contenu: "ia",
    message_generation: null,
    envoyee_le: null,
    veille_notifiee_le: null,
    joindre_facture: true,
    created_at: "2026-12-10T00:00:00.000Z",
    ...surcharge,
  };
}

function facture(surcharge: Partial<FactureRelancee> = {}): FactureRelancee {
  return {
    id: "f1",
    user_id: "u1",
    client_id: "c1",
    numero: "FAC-2026-001",
    montant_ttc: 100000,
    emise_le: "2026-11-01",
    echeance: "2026-12-01",
    statut: "en_attente",
    brouillon: false,
    fichier_chemin: null,
    relances_en_pause_jusqu_au: null,
    relances_arretees: false,
    clients: { nom: "Client Test", email: "client@exemple.com", telephone: null },
    ...surcharge,
  };
}

function creerMonde(depart: {
  relance?: Partial<Relance> | null;
  facture?: Partial<FactureRelancee>;
  parametres?: Partial<Parametres>;
  echecs?: number;
  dejaReservee?: boolean;
}) {
  const laRelance = depart.relance === null ? null : relance(depart.relance);
  const laFacture = facture(depart.facture);
  const parametres = { ...PARAMETRES_PAR_DEFAUT, nom_affiche: "KODE", ...depart.parametres };
  const envoyes: Email[] = [];
  const pauses: number[] = [];
  let echecsRestants = depart.echecs ?? 0;

  const depot: DepotEnvoiRelance = {
    async chargerContexte(): Promise<ContexteRelance | null> {
      if (!laRelance) return null;
      return {
        relance: { ...laRelance },
        facture: laFacture,
        parametres,
        reglement: calculerReglement(laFacture.montant_ttc, []),
      };
    },
    async annuler(_id, autorises) {
      if (autorises.includes(laRelance!.statut)) laRelance!.statut = "annulee";
    },
    async reserver(_id, autorises, maintenant) {
      if (depart.dejaReservee) return false;
      if (!autorises.includes(laRelance!.statut) || laRelance!.envoyee_le !== null) return false;
      laRelance!.statut = "envoyee";
      laRelance!.envoyee_le = maintenant;
      return true;
    },
    async liberer(_id, statut) {
      laRelance!.statut = statut;
      laRelance!.envoyee_le = null;
    },
    async piecesJointes() {
      return [];
    },
  };

  return {
    relance: laRelance,
    envoyes,
    pauses,
    deps: {
      depot,
      envoyerEmail: async (email: Email) => {
        if (echecsRestants > 0) {
          echecsRestants--;
          throw new Error("SMTP en panne");
        }
        envoyes.push(email);
      },
      adresseReponse: (id: string) => `kode+relance-${id}@exemple.com`,
      attendre: async (tentative: number) => void pauses.push(tentative),
      aujourdhui: AUJOURDHUI,
      maintenant: () => "2026-12-15T09:00:00.000Z",
    },
  };
}

afterEach(() => vi.restoreAllMocks());

describe("envoyer une relance", () => {
  it("envoie une relance validée et la marque envoyée", async () => {
    const monde = creerMonde({});

    expect(await envoyerRelancePrete("r1", monde.deps)).toBe("envoyée");
    expect(monde.envoyes).toHaveLength(1);
    expect(monde.envoyes[0].destinataire).toBe("client@exemple.com");
    expect(monde.envoyes[0].repondreA).toBe("kode+relance-r1@exemple.com");
    expect(monde.relance).toMatchObject({ statut: "envoyee", envoyee_le: "2026-12-15T09:00:00.000Z" });
  });

  it("remplace les balises par les valeurs de la facture", async () => {
    const monde = creerMonde({});

    await envoyerRelancePrete("r1", monde.deps);

    expect(monde.envoyes[0].html).toContain("FAC-2026-001");
    expect(monde.envoyes[0].html).not.toContain("{{");
  });

  it("n'envoie pas un brouillon tant que la validation est obligatoire", async () => {
    const monde = creerMonde({ relance: { statut: "brouillon" } });

    expect(await envoyerRelancePrete("r1", monde.deps)).toBe("ignoré");
    expect(monde.envoyes).toHaveLength(0);
    expect(monde.relance?.statut).toBe("brouillon");
  });

  it("envoie un brouillon quand l'utilisateur a désactivé la validation", async () => {
    const monde = creerMonde({
      relance: { statut: "brouillon" },
      parametres: { validation_relances: false },
    });

    expect(await envoyerRelancePrete("r1", monde.deps)).toBe("envoyée");
  });

  it("n'envoie pas une relance prévue pour plus tard", async () => {
    const monde = creerMonde({ relance: { prevue_le: "2026-12-16" } });

    expect(await envoyerRelancePrete("r1", monde.deps)).toBe("ignoré");
    expect(monde.envoyes).toHaveLength(0);
  });

  it("n'envoie pas une relance sans texte", async () => {
    const monde = creerMonde({ relance: { contenu: null } });

    expect(await envoyerRelancePrete("r1", monde.deps)).toBe("ignoré");
  });

  it("n'envoie pas deux fois une relance déjà envoyée", async () => {
    const monde = creerMonde({ relance: { statut: "envoyee", envoyee_le: "2026-12-14T00:00:00.000Z" } });

    expect(await envoyerRelancePrete("r1", monde.deps)).toBe("ignoré");
    expect(monde.envoyes).toHaveLength(0);
  });

  it("ignore une relance introuvable", async () => {
    const monde = creerMonde({ relance: null });

    expect(await envoyerRelancePrete("r1", monde.deps)).toBe("ignoré");
  });

  it("annule la relance si la facture a été payée entre-temps", async () => {
    const monde = creerMonde({ facture: { statut: "payee" } });

    expect(await envoyerRelancePrete("r1", monde.deps)).toBe("annulée");
    expect(monde.envoyes).toHaveLength(0);
    expect(monde.relance?.statut).toBe("annulee");
  });

  it("annule la relance si les relances de la facture sont arrêtées", async () => {
    const monde = creerMonde({ facture: { relances_arretees: true } });

    expect(await envoyerRelancePrete("r1", monde.deps)).toBe("annulée");
  });

  it("annule la relance si la facture est en pause jusqu'à aujourd'hui inclus", async () => {
    const monde = creerMonde({ facture: { relances_en_pause_jusqu_au: AUJOURDHUI } });

    expect(await envoyerRelancePrete("r1", monde.deps)).toBe("annulée");
    expect(monde.envoyes).toHaveLength(0);
  });

  it("envoie la relance dès le lendemain de la fin de la pause", async () => {
    const monde = creerMonde({ facture: { relances_en_pause_jusqu_au: "2026-12-14" } });

    expect(await envoyerRelancePrete("r1", monde.deps)).toBe("envoyée");
  });

  it("annule la relance si la facture n'est pas encore en retard", async () => {
    const monde = creerMonde({ facture: { echeance: AUJOURDHUI } });

    expect(await envoyerRelancePrete("r1", monde.deps)).toBe("annulée");
  });

  it("annule la relance d'un client sans e-mail ni téléphone", async () => {
    const monde = creerMonde({ facture: { clients: { nom: "Injoignable", email: null, telephone: null } } });

    expect(await envoyerRelancePrete("r1", monde.deps)).toBe("annulée");
  });

  it("laisse en attente la relance d'un client joignable par WhatsApp seulement", async () => {
    const monde = creerMonde({
      facture: { clients: { nom: "WhatsApp", email: null, telephone: "+22890123456" } },
    });

    expect(await envoyerRelancePrete("r1", monde.deps)).toBe("ignoré");
    expect(monde.relance?.statut).toBe("validee");
  });

  it("n'envoie rien si un autre traitement a déjà réservé la relance", async () => {
    const monde = creerMonde({ dejaReservee: true });

    expect(await envoyerRelancePrete("r1", monde.deps)).toBe("ignoré");
    expect(monde.envoyes).toHaveLength(0);
  });

  it("réessaie une fois après un échec d'envoi", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const monde = creerMonde({ echecs: 1 });

    expect(await envoyerRelancePrete("r1", monde.deps)).toBe("envoyée");
    expect(monde.envoyes).toHaveLength(1);
    expect(monde.pauses).toEqual([1]);
  });

  it("rend son statut à la relance quand tous les envois échouent", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const monde = creerMonde({ echecs: 2 });

    expect(await envoyerRelancePrete("r1", monde.deps)).toBe("erreur");
    expect(monde.envoyes).toHaveLength(0);
    expect(monde.relance).toMatchObject({ statut: "validee", envoyee_le: null });
  });
});
