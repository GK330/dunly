import { describe, expect, it } from "vitest";
import { cleIdentifiant, identifiantMessage } from "@/lib/messagerie";
import { citeLeNumero, rattacherReponse, type FactureDuClient } from "@/lib/rattachement-reponse";

const UTILISATEUR = "u1";

function facture(numero: string, statut: string, emise_le: string, id = numero): FactureDuClient {
  return { id, user_id: UTILISATEUR, numero, statut, emise_le, created_at: `${emise_le}T10:00:00Z` };
}

const ANCIENNE_PAYEE = facture("FAC-2026-001", "payee", "2026-10-01");
const EN_ATTENTE = facture("FAC-2026-004", "en_attente", "2026-11-15");
const RECENTE_PAYEE = facture("FAC-2026-009", "payee", "2026-12-01");

describe("rattachement d'un e-mail de client", () => {
  it("une réponse à une relance va à la facture de la relance", () => {
    const relance = { id: "r1", user_id: UTILISATEUR, facture_id: "f-relance" };

    expect(rattacherReponse("Re: FAC-2026-009", relance, [RECENTE_PAYEE])).toEqual({
      user_id: UTILISATEUR,
      facture_id: "f-relance",
      relance_id: "r1",
    });
  });

  it("la facture citée dans le sujet l'emporte", () => {
    const rattachement = rattacherReponse("Question sur la facture FAC-2026-001", null, [
      ANCIENNE_PAYEE,
      EN_ATTENTE,
    ]);

    expect(rattachement).toEqual({ user_id: UTILISATEUR, facture_id: "FAC-2026-001", relance_id: null });
  });

  it("sans numéro cité : la dernière facture non payée", () => {
    const rattachement = rattacherReponse("Bonjour", null, [ANCIENNE_PAYEE, EN_ATTENTE, RECENTE_PAYEE]);

    expect(rattachement?.facture_id).toBe("FAC-2026-004");
  });

  it("toutes payées : la plus récente, pour que l'utilisateur soit quand même prévenu", () => {
    expect(rattacherReponse(null, null, [ANCIENNE_PAYEE, RECENTE_PAYEE])?.facture_id).toBe("FAC-2026-009");
  });

  it("client sans facture ou expéditeur inconnu : ignoré", () => {
    expect(rattacherReponse("Bonjour", null, [])).toBeNull();
  });
});

describe("numéro cité dans le sujet", () => {
  it("reconnaît le numéro entier, sans tenir compte de la casse", () => {
    expect(citeLeNumero("Re: Facture n° fac-2026-001 : paiement", "FAC-2026-001")).toBe(true);
    expect(citeLeNumero("FAC-2026-001", "FAC-2026-001")).toBe(true);
  });

  it("ne confond pas deux numéros qui commencent pareil", () => {
    expect(citeLeNumero("Facture FAC-2026-0011", "FAC-2026-001")).toBe(false);
    expect(citeLeNumero("Facture FAC-2026-001", "FAC-2026-00")).toBe(false);
  });
});

describe("identifiant des messages déjà relevés", () => {
  it("compare les identifiants sans chevrons ni casse", () => {
    expect(cleIdentifiant("<ABC@mail.gmail.com>")).toBe(cleIdentifiant("abc@mail.gmail.com"));
  });

  it("à défaut d'identifiant, utilise la boîte et le numéro du message", () => {
    expect(identifiantMessage(undefined, "boite@gmail.com", 42)).toBe("boite@gmail.com:42");
    expect(identifiantMessage("<id@x>", "boite@gmail.com", 42)).toBe("<id@x>");
  });
});
