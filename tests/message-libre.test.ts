import { describe, expect, it } from "vitest";
import {
  assemblerBrouillon,
  composerMessageLibre,
  nettoyerCorps,
  nombresInconnus,
  sujetAuNomDe,
  lireMessageLibre,
  nomFichierSur,
  texteParDefaut,
} from "@/lib/message-libre";

describe("message libre", () => {
  it("propose la formule d'appel au nom du client et la signature", () => {
    const texte = texteParDefaut("Awa", "Cordialement,\nKODE");

    expect(texte.startsWith("Bonjour Awa,")).toBe(true);
    expect(texte.endsWith("Cordialement,\nKODE")).toBe(true);
  });

  it("refuse un objet vide, sur plusieurs lignes, ou un message vide", () => {
    expect(() => lireMessageLibre("", "Bonjour")).toThrow();
    expect(() => lireMessageLibre("Objet\nCc: autre@exemple.test", "Bonjour")).toThrow();
    expect(() => lireMessageLibre("Objet", "   ")).toThrow();
    expect(lireMessageLibre("  Vos documents ", " Bonjour ")).toEqual({
      sujet: "Vos documents",
      texte: "Bonjour",
    });
  });

  it("met le texte en paragraphes sans laisser passer de balise", () => {
    const html = composerMessageLibre("Bonjour <b>Awa</b>,\n\n\n\nVoici vos documents.\nMerci.");

    expect(html).toBe(
      "<p>Bonjour &lt;b&gt;Awa&lt;/b&gt;,</p>\n<p>Voici vos documents.<br>Merci.</p>"
    );
  });

  it("signale les nombres que l'assistant a écrits sans qu'ils viennent des données", () => {
    const sources = "Facture FAC-2026-002, 300 000 FCFA, échéance 31/10/2026, déjà réglé 150 000 FCFA";

    expect(nombresInconnus("La facture FAC-2026-002 de 300 000 FCFA est due le 31/10/2026.", sources)).toEqual([]);
    expect(nombresInconnus("Il reste 175 000 FCFA à régler avant 2027.", sources)).toEqual(["175000", "2027"]);
    expect(nombresInconnus("Nous proposons 2 services.", sources)).toEqual([]);
  });

  it("assemble le brouillon de l'assistant avec la formule d'appel et la signature", () => {
    expect(assemblerBrouillon("Awa", " Voici vos documents. ", "Cordialement,\nKODE")).toBe(
      "Bonjour Awa,\n\nVoici vos documents.\n\nCordialement,\nKODE"
    );
  });

  it("retire du texte de l'assistant la formule d'appel et la formule de politesse en double", () => {
    expect(nettoyerCorps("Bonjour Madame, nous vous envoyons vos documents. Merci.")).toBe(
      "Nous vous envoyons vos documents. Merci."
    );
    expect(nettoyerCorps("Bonjour Mme Awa,\n\nVoici vos documents.\n\nCordialement,\nKODE")).toBe(
      "Voici vos documents."
    );
    expect(nettoyerCorps("Voici vos documents.\n\nMerci pour votre confiance.")).toBe(
      "Voici vos documents.\n\nMerci pour votre confiance."
    );
  });

  it("fait commencer l'objet par le nom de l'entreprise, écrit comme dans les paramètres", () => {
    expect(sujetAuNomDe("KODE", "Kode - Proposition de services")).toBe("KODE - proposition de services");
    expect(sujetAuNomDe("KODE", "Vos documents")).toBe("KODE - vos documents");
    expect(sujetAuNomDe("", " Vos  documents ")).toBe("Vos documents");
  });

  it("nettoie le nom des fichiers joints", () => {
    expect(nomFichierSur("contrat: v2/final?.pdf")).toBe("contrat_ v2_final_.pdf");
    expect(nomFichierSur("")).toBe("document");
  });
});
