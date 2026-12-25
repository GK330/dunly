import { describe, expect, it } from "vitest";
import {
  composerClavier,
  composerMessage,
  composerResume,
  creerCodeLiaison,
  empreinteResume,
  lireCodeLiaison,
  lireLiaison,
  resumeANouveau,
  retirerActions,
  secretsIdentiques,
  secretWebhook,
} from "@/lib/telegram";

const JETON = "123456:jeton-d-essai";
const COMPTE = "3f2b8c1e-9a4d-4e7b-b1c2-0d5e6f7a8b9c";
const MAINTENANT = new Date("2026-01-10T08:00:00Z");

describe("code de liaison", () => {
  it("retrouve le compte à partir d'un code valable", () => {
    const code = creerCodeLiaison(COMPTE, JETON, MAINTENANT);

    expect(code).toMatch(/^[A-Za-z0-9_-]{1,64}$/);
    expect(lireCodeLiaison(code, JETON, MAINTENANT)).toBe(COMPTE);
  });

  it("refuse un code expiré", () => {
    const code = creerCodeLiaison(COMPTE, JETON, MAINTENANT);
    const plusTard = new Date(MAINTENANT.getTime() + 31 * 60 * 1000);

    expect(lireCodeLiaison(code, JETON, plusTard)).toBeNull();
  });

  it("refuse un code modifié ou signé avec un autre jeton", () => {
    const code = creerCodeLiaison(COMPTE, JETON, MAINTENANT);
    const modifie = (code[0] === "A" ? "B" : "A") + code.slice(1);

    expect(lireCodeLiaison(modifie, JETON, MAINTENANT)).toBeNull();
    expect(lireCodeLiaison(code, "autre-jeton", MAINTENANT)).toBeNull();
    expect(lireCodeLiaison("", JETON, MAINTENANT)).toBeNull();
  });
});

describe("secret du webhook", () => {
  it("n'accepte que le secret dérivé du jeton", () => {
    const secret = secretWebhook(JETON);

    expect(secret).toMatch(/^[a-f0-9]{64}$/);
    expect(secret).not.toContain(JETON);
    expect(secretsIdentiques(secret, secret)).toBe(true);
    expect(secretsIdentiques(secretWebhook("autre"), secret)).toBe(false);
    expect(secretsIdentiques(null, secret)).toBe(false);
  });
});

describe("liaison d'un compte", () => {
  it("lit la conversation reliée, sinon rien", () => {
    expect(lireLiaison({ telegram: { chat_id: "42" } })).toEqual({ chat_id: "42", resume_le: undefined });
    expect(lireLiaison({ telegram: null })).toBeNull();
    expect(lireLiaison({ invite: true })).toBeNull();
    expect(lireLiaison(undefined)).toBeNull();
    expect(lireLiaison({ telegram: { chat_id: "42", resume_le: "2026-01-10", resume_empreinte: "abc" } })).toEqual({
      chat_id: "42",
      resume_le: "2026-01-10",
      resume_empreinte: "abc",
    });
  });
});

describe("mise en forme", () => {
  it("échappe le texte venu des clients", () => {
    expect(composerMessage("Réponse <client>", "a & b")).toBe("<b>Réponse &lt;client&gt;</b>\n\na &amp; b");
  });

  it("coupe un message trop long pour Telegram", () => {
    expect(composerMessage("Sujet", "x".repeat(6000)).length).toBeLessThan(4096);
  });

  it("ne garde que les liens publics et place les actions en premier", () => {
    const clavier = composerClavier(
      [
        { libelle: "Local", url: "http://localhost:3000/relances" },
        { libelle: "En ligne", url: "https://exemple.fr/relances" },
      ],
      [{ libelle: "Valider", donnees: "valider:1" }]
    );

    expect(clavier).toEqual({
      inline_keyboard: [
        [{ text: "Valider", callback_data: "valider:1" }],
        [{ text: "En ligne", url: "https://exemple.fr/relances" }],
      ],
    });
    expect(composerClavier([{ libelle: "Local", url: "/relances" }])).toBeUndefined();
    expect(retirerActions(clavier)).toEqual({
      inline_keyboard: [[{ text: "En ligne", url: "https://exemple.fr/relances" }]],
    });
  });
});

describe("résumé du matin", () => {
  const vide = {
    nombreEnRetard: 0,
    enRetard: 0,
    nombreAValider: 0,
    nombreEcheancesAujourdhui: 0,
    echeancesAujourdhui: 0,
    nombreEcheancesSemaine: 0,
    echeancesSemaine: 0,
    encaisseCeMois: 150000,
  };

  it("n'envoie rien quand il n'y a rien à signaler", () => {
    expect(composerResume(vide)).toBeNull();
  });

  it("liste les retards, les relances et les échéances", () => {
    const resume = composerResume({
      ...vide,
      nombreEnRetard: 2,
      enRetard: 300000,
      nombreAValider: 1,
      nombreEcheancesSemaine: 1,
      echeancesSemaine: 50000,
    });

    expect(resume).toContain("2 factures en retard");
    expect(resume).toContain("1 relance à valider");
    expect(resume).toContain("1 échéance dans les 7 jours");
    expect(resume).toContain("Encaissé ce mois-ci");
  });

  it("signale à part une échéance qui tombe aujourd'hui", () => {
    const resume = composerResume({ ...vide, nombreEcheancesAujourdhui: 1, echeancesAujourdhui: 28250 });

    expect(resume).toContain("1 échéance aujourd’hui : 28\u202f250 FCFA");
    expect(resume).not.toContain("dans les 7 jours");
  });

  it("ne renvoie pas un point identique au dernier envoyé", () => {
    const resume = composerResume({ ...vide, nombreEnRetard: 1, enRetard: 56250 })!;
    const liaison = { chat_id: "42", resume_empreinte: empreinteResume(resume) };

    expect(resumeANouveau(resume, liaison)).toBe(false);
    expect(resumeANouveau(resume, { chat_id: "42" })).toBe(true);
  });

  it("renvoie le point dès qu'un chiffre change", () => {
    const hier = composerResume({ ...vide, nombreEnRetard: 1, enRetard: 56250 })!;
    const aujourdhui = composerResume({ ...vide, nombreEnRetard: 1, enRetard: 28250 })!;

    expect(resumeANouveau(aujourdhui, { chat_id: "42", resume_empreinte: empreinteResume(hier) })).toBe(true);
  });

  it("n'envoie rien quand il n'y a rien à signaler, quelle que soit l'empreinte", () => {
    expect(resumeANouveau(null, { chat_id: "42" })).toBe(false);
  });
});
