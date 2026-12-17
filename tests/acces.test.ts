import { describe, expect, it } from "vitest";
import { estAdresseAutorisee, estCompteAutorise, estTesteur, peutCreerUnCompte } from "@/lib/acces";

const ENV = { EMAILS_AUTORISES: "equipe@kode.tg, Chef@Kode.tg", EMAILS_TESTEURS: "testeur@exemple.com" };
const AVEC_CODE = { EMAILS_AUTORISES: "equipe@kode.tg", CODE_INVITATION: "mangue-verte-2026" };

describe("accès à l'application", () => {
  it("accepte l'équipe et les testeurs invités, sans tenir compte de la casse", () => {
    expect(estAdresseAutorisee("equipe@kode.tg", ENV)).toBe(true);
    expect(estAdresseAutorisee("chef@kode.tg", ENV)).toBe(true);
    expect(estAdresseAutorisee(" Testeur@Exemple.com ", ENV)).toBe(true);
  });

  it("refuse une adresse qui n'est dans aucune liste", () => {
    expect(estAdresseAutorisee("inconnu@exemple.com", ENV)).toBe(false);
    expect(estAdresseAutorisee(undefined, ENV)).toBe(false);
    expect(estAdresseAutorisee("", ENV)).toBe(false);
  });

  it("refuse les inconnus même si seule la liste des testeurs est définie", () => {
    expect(estAdresseAutorisee("inconnu@exemple.com", { EMAILS_TESTEURS: "testeur@exemple.com" })).toBe(false);
  });

  it("accepte tout compte connecté quand aucune liste n'est définie", () => {
    expect(estAdresseAutorisee("nimporte@exemple.com", {})).toBe(true);
  });
});

describe("comptes de test", () => {
  it("traite comme compte de test toute adresse hors de l'équipe", () => {
    expect(estTesteur("testeur@exemple.com", ENV)).toBe(true);
    expect(estTesteur("TESTEUR@exemple.com", ENV)).toBe(true);
    expect(estTesteur("invite-par-code@exemple.com", AVEC_CODE)).toBe(true);
  });

  it("laisse tous les droits à l'équipe", () => {
    expect(estTesteur("equipe@kode.tg", ENV)).toBe(false);
    expect(estTesteur("Equipe@Kode.tg", AVEC_CODE)).toBe(false);
  });

  it("ne restreint personne quand aucune équipe n'est définie", () => {
    expect(estTesteur("nimporte@exemple.com", {})).toBe(false);
    expect(estTesteur(null, ENV)).toBe(false);
  });
});

describe("création d'un compte avec un code d'invitation", () => {
  it("accepte le bon code, espaces autour compris", () => {
    expect(peutCreerUnCompte("nouveau@exemple.com", "mangue-verte-2026", AVEC_CODE)).toBe(true);
    expect(peutCreerUnCompte("nouveau@exemple.com", "  mangue-verte-2026 ", AVEC_CODE)).toBe(true);
  });

  it("refuse un code faux, incomplet, trop long ou absent", () => {
    expect(peutCreerUnCompte("nouveau@exemple.com", "mangue-verte-2025", AVEC_CODE)).toBe(false);
    expect(peutCreerUnCompte("nouveau@exemple.com", "mangue", AVEC_CODE)).toBe(false);
    expect(peutCreerUnCompte("nouveau@exemple.com", "mangue-verte-2026x", AVEC_CODE)).toBe(false);
    expect(peutCreerUnCompte("nouveau@exemple.com", "", AVEC_CODE)).toBe(false);
  });

  it("dispense de code une adresse de l'équipe", () => {
    expect(peutCreerUnCompte("equipe@kode.tg", "", AVEC_CODE)).toBe(true);
  });

  it("sans code défini, s'en remet aux listes d'adresses", () => {
    expect(peutCreerUnCompte("testeur@exemple.com", "", ENV)).toBe(true);
    expect(peutCreerUnCompte("inconnu@exemple.com", "n'importe", ENV)).toBe(false);
    expect(peutCreerUnCompte("nimporte@exemple.com", "", {})).toBe(true);
  });
});

describe("compte déjà créé", () => {
  it("laisse entrer un compte créé avec le code, même hors des listes", () => {
    expect(estCompteAutorise({ email: "invite@exemple.com", invite: true }, AVEC_CODE)).toBe(true);
  });

  it("refuse un compte hors des listes et sans invitation", () => {
    expect(estCompteAutorise({ email: "inconnu@exemple.com", invite: false }, AVEC_CODE)).toBe(false);
  });

  it("laisse entrer l'équipe sans marque d'invitation", () => {
    expect(estCompteAutorise({ email: "equipe@kode.tg", invite: false }, AVEC_CODE)).toBe(true);
  });
});
