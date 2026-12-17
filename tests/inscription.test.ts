import { describe, expect, it } from "vitest";
import { lireInscription, verifierMotDePasse } from "@/lib/inscription";
import { cheminLogo, typeDuLogo, verifierLogo, TAILLE_MAX_LOGO } from "@/lib/logo";

const VALIDE = {
  entreprise: "  KODE  ",
  email: " Contact@Kode.TG ",
  motDePasse: "motdepasse",
  coordonnees: "Lomé, Togo\n+228 90 00 00 00",
};

describe("création d'un compte", () => {
  it("nettoie le nom et met l'adresse en minuscules", () => {
    expect(lireInscription(VALIDE)).toEqual({
      entreprise: "KODE",
      email: "contact@kode.tg",
      motDePasse: "motdepasse",
      coordonnees: "Lomé, Togo\n+228 90 00 00 00",
    });
  });

  it("refuse une inscription sans nom d'entreprise", () => {
    expect(() => lireInscription({ ...VALIDE, entreprise: "   " })).toThrow(/nom de votre entreprise/);
  });

  it("refuse une adresse e-mail invalide", () => {
    expect(() => lireInscription({ ...VALIDE, email: "kode.tg" })).toThrow(/adresse e-mail/);
  });

  it("refuse une inscription sans coordonnées", () => {
    expect(() => lireInscription({ ...VALIDE, coordonnees: "" })).toThrow(/coordonnées/);
  });

  it("refuse les champs qui ne sont pas du texte", () => {
    expect(() => lireInscription({ ...VALIDE, entreprise: 42 })).toThrow();
    expect(() => lireInscription({ ...VALIDE, motDePasse: null })).toThrow(/au moins 8/);
  });

  it("exige un mot de passe de 8 caractères au moins, sans rogner les espaces", () => {
    expect(() => verifierMotDePasse("1234567")).toThrow(/au moins 8/);
    expect(verifierMotDePasse("12345678")).toBe("12345678");
    expect(verifierMotDePasse(" 1234567")).toBe(" 1234567");
    expect(() => verifierMotDePasse("x".repeat(73))).toThrow(/dépasser/);
  });
});

describe("logo de l'entreprise", () => {
  const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);
  const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);

  it("reconnaît un PNG et un JPEG à leur contenu", () => {
    expect(typeDuLogo(PNG)).toBe("image/png");
    expect(typeDuLogo(JPEG)).toBe("image/jpeg");
  });

  it("refuse un fichier qui n'est pas une image, même renommé", () => {
    expect(() => verifierLogo(new TextEncoder().encode("<svg onload=alert(1)>"))).toThrow(/JPG ou PNG/);
    expect(() => verifierLogo(new TextEncoder().encode("%PDF-1.7"))).toThrow(/JPG ou PNG/);
  });

  it("refuse un fichier vide ou trop lourd", () => {
    expect(() => verifierLogo(new Uint8Array())).toThrow(/Choisissez/);
    const lourd = new Uint8Array(TAILLE_MAX_LOGO + 1);
    lourd.set(PNG);
    expect(() => verifierLogo(lourd)).toThrow(/1 Mo/);
  });

  it("range le logo dans le dossier du compte", () => {
    expect(cheminLogo("u1")).toBe("u1/logo/logo");
  });
});
