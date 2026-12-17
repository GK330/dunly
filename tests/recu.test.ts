import { describe, expect, it } from "vitest";
import { composerEmailFacture, nomFichierFacture } from "@/lib/envoi-facture";
import { formaterMontant } from "@/lib/facture";
import { CID_LOGO, habillerEmail } from "@/lib/habillage-email";
import { calculerReglement, enEuros } from "@/lib/paiements";
import {
  composerEmailRecu,
  estModePaiement,
  numeroRecuSuivant,
  phraseRecu,
  type DonneesRecu,
} from "@/lib/recu";

const DONNEES: DonneesRecu = {
  numeroRecu: "R-2026-0007",
  emetteur: "KODE Dev",
  coordonnees: "Lomé, Togo",
  client: "Boulangerie <Martin>",
  clientEmail: "contact@martin.test",
  numeroFacture: "2026-042",
  dateFacture: "01/09/2026",
  montant: "250 000 FCFA",
  mode: "mobile_money",
  datePaiement: "08/12/2026",
  montantFacture: "250 000 FCFA",
  totalRegle: "250 000 FCFA",
  resteAPayer: "0 FCFA",
  paiementUnique: true,
  soldee: true,
  signature: "Cordialement,\nKODE Dev",
};

describe("numeroRecuSuivant", () => {
  it("commence à 0001 quand aucun reçu n'existe pour l'année", () => {
    expect(numeroRecuSuivant(2026, null)).toBe("R-2026-0001");
  });

  it("suit le dernier numéro de l'année", () => {
    expect(numeroRecuSuivant(2026, "R-2026-0041")).toBe("R-2026-0042");
    expect(numeroRecuSuivant(2026, "R-2026-9999")).toBe("R-2026-10000");
  });

  it("repart de 0001 si le dernier numéro est d'une autre année ou illisible", () => {
    expect(numeroRecuSuivant(2027, "R-2026-0041")).toBe("R-2027-0001");
    expect(numeroRecuSuivant(2026, "R-2026-abc")).toBe("R-2026-0001");
  });
});

describe("estModePaiement", () => {
  it("n'accepte que les modes de la liste", () => {
    expect(estModePaiement("mobile_money")).toBe(true);
    expect(estModePaiement("bitcoin")).toBe(false);
    expect(estModePaiement("toString")).toBe(false);
    expect(estModePaiement(null)).toBe(false);
  });
});

describe("reçu", () => {
  it("confirme le montant et la facture réglée", () => {
    expect(phraseRecu(DONNEES)).toContain("la somme de 250 000 FCFA");
    expect(phraseRecu(DONNEES)).toContain("facture n° 2026-042");
  });

  it("distingue un acompte, un solde et un règlement intégral", () => {
    expect(phraseRecu(DONNEES)).toContain("règlement intégral");

    const acompte = { ...DONNEES, paiementUnique: false, soldee: false, resteAPayer: "150 000 FCFA" };
    expect(phraseRecu(acompte)).toContain("règlement partiel");
    expect(phraseRecu(acompte)).toContain("Reste à payer : 150 000 FCFA");
    expect(composerEmailRecu(acompte).html).toContain("Reste à payer : 150 000 FCFA");

    expect(phraseRecu({ ...DONNEES, paiementUnique: false })).toContain("règlement du solde");
  });

  it("compose l'e-mail avec le numéro du reçu, le mode de paiement et la signature", () => {
    const email = composerEmailRecu(DONNEES);

    expect(email.sujet).toBe("KODE Dev - paiement bien reçu (facture 2026-042)");
    expect(email.html).toContain("Bonjour Boulangerie &lt;Martin&gt;,");
    expect(email.html).toContain("Votre reçu R-2026-0007 est en pièce jointe");
    expect(email.html).toContain("mobile money");
    expect(email.html).toContain("KODE Dev");
  });
});

describe("formaterMontant", () => {
  it("affiche les francs CFA sans centimes", () => {
    expect(formaterMontant(1250000).replace(/\s/g, " ")).toBe("1 250 000 FCFA");
    expect(formaterMontant(null)).toBe("—");
  });
});

describe("paiements", () => {
  it("calcule le total réglé et le reste à payer", () => {
    expect(calculerReglement(300000, [])).toEqual({ regle: 0, reste: 300000, soldee: false });
    expect(calculerReglement(300000, [{ montant: 100000 }, { montant: 50000 }])).toEqual({
      regle: 150000,
      reste: 150000,
      soldee: false,
    });
    expect(calculerReglement(300000, [{ montant: 100000 }, { montant: 200000 }]).soldee).toBe(true);
  });

  it("convertit les francs CFA en euros à la parité fixe", () => {
    expect(enEuros(655957)).toBe(1000);
    expect(enEuros(300000)).toBe(457.35);
  });
});

describe("envoi de la facture", () => {
  const FACTURE = {
    numero: "FAC-2026-002",
    montant: "300 000 FCFA",
    dateFacture: "01/10/2026",
    echeance: "31/10/2026",
    reglement: null,
    avecPdf: true,
    signature: "Cordialement,\nKODE Dev",
  };

  it("annonce la pièce jointe et rappelle montant et échéance", () => {
    const email = composerEmailFacture(FACTURE);

    expect(email.sujet).toBe("Facture FAC-2026-002");
    expect(email.html).toContain("<p>Bonjour,</p>");
    expect(email.html).toContain("en pièce jointe");
    expect(email.html).toContain("300 000 FCFA, à régler avant le 31/10/2026");
    expect(email.html).not.toContain("Reste à payer");
  });

  it("s'adresse au client par son nom et cite l'entreprise et la prestation", () => {
    const email = composerEmailFacture({
      ...FACTURE,
      client: "Boulangerie <Martin>",
      entreprise: "KODE",
      objet: "Création du site web",
    });

    expect(email.sujet).toBe("KODE - Création du site web (facture FAC-2026-002)");
    expect(email.html).toContain("Bonjour Boulangerie &lt;Martin&gt;,");
    expect(email.html).toContain("la facture FAC-2026-002 pour « Création du site web »");
  });

  it("indique le reste à payer quand un acompte a été versé, et s'adapte sans PDF", () => {
    const email = composerEmailFacture({
      ...FACTURE,
      avecPdf: false,
      reglement: { dejaRegle: "100 000 FCFA", resteAPayer: "200 000 FCFA" },
    });

    expect(email.html).not.toContain("pièce jointe");
    expect(email.html).toContain("Reste à payer : 200 000 FCFA");
  });

  it("donne au PDF un nom de fichier sans caractère gênant", () => {
    expect(nomFichierFacture("FAC 2026/002")).toBe("facture-FAC_2026_002.pdf");
  });
});

describe("habillage des e-mails", () => {
  it("ajoute le logo, le nom et les coordonnées sous le message", () => {
    const html = habillerEmail(
      "<p>Bonjour</p>",
      { nom: "KODE <Dev>", coordonnees: "Lomé, Togo\n+228 90 00 00 00" },
      "contact@kode.test"
    );

    expect(html).toContain("<p>Bonjour</p>");
    expect(html).toContain(`cid:${CID_LOGO}`);
    expect(html).toContain("KODE &lt;Dev&gt;");
    expect(html).toContain("Lomé, Togo<br>+228 90 00 00 00<br>contact@kode.test");
  });

  it("ne répète pas l'adresse si elle figure déjà dans les coordonnées", () => {
    const html = habillerEmail("", { nom: "KODE", coordonnees: "Contact@kode.test" }, "contact@kode.test");

    expect(html.match(/kode\.test/gi)).toHaveLength(1);
  });
});
