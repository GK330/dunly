import { describe, expect, it } from "vitest";
import { estAdresseAutorisee, estTesteur } from "@/lib/acces";

const ENV = { EMAILS_AUTORISES: "equipe@kode.tg, Chef@Kode.tg", EMAILS_TESTEURS: "testeur@exemple.com" };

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

  it("ne reconnaît comme testeur que les adresses de la liste des testeurs", () => {
    expect(estTesteur("testeur@exemple.com", ENV)).toBe(true);
    expect(estTesteur("TESTEUR@exemple.com", ENV)).toBe(true);
    expect(estTesteur("equipe@kode.tg", ENV)).toBe(false);
    expect(estTesteur(null, ENV)).toBe(false);
    expect(estTesteur("testeur@exemple.com", {})).toBe(false);
  });
});
