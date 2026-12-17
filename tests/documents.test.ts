import { describe, expect, it } from "vitest";
import { composerEmailDevis, estExpire, messageWhatsAppDevis } from "@/lib/devis";
import { messageWhatsAppFacture } from "@/lib/envoi-facture";
import { composerExport } from "@/lib/export-comptable";
import { bilanClient } from "@/lib/fiche-client";
import { lireLignes, numeroSuivant, totalLigne, totalLignes } from "@/lib/lignes";
import { formaterTelephone, lienWhatsApp, telephoneFacultatif } from "@/lib/whatsapp";

describe("lignes d'un document", () => {
  it("calcule le total de chaque ligne et du document, au franc près", () => {
    expect(totalLigne({ quantite: 3, prix_unitaire: 150000 })).toBe(450000);
    expect(totalLigne({ quantite: 1.5, prix_unitaire: 33333 })).toBe(50000);
    expect(
      totalLignes([
        { quantite: 2, prix_unitaire: 75000 },
        { quantite: 1, prix_unitaire: 25000 },
      ])
    ).toBe(175000);
  });

  it("lit les lignes saisies, avec des montants écrits à la française", () => {
    expect(
      lireLignes([{ designation: "  Montage vidéo ", quantite: "2", prix_unitaire: "75 000" }])
    ).toEqual([{ designation: "Montage vidéo", quantite: 2, prix_unitaire: 75000 }]);
  });

  it("refuse un document vide, une ligne sans désignation ou une quantité nulle", () => {
    expect(() => lireLignes([])).toThrow("au moins une ligne");
    expect(() => lireLignes([{ designation: "", quantite: 1, prix_unitaire: 10 }])).toThrow("Ligne 1");
    expect(() => lireLignes([{ designation: "Site", quantite: 0, prix_unitaire: 10 }])).toThrow("quantité");
    expect(() => lireLignes([{ designation: "Offert", quantite: 1, prix_unitaire: 0 }])).toThrow("total");
  });
});

describe("numérotation", () => {
  it("commence à 001 puis suit le plus grand numéro de l'année", () => {
    expect(numeroSuivant("facture", 2026, [])).toBe("FAC-2026-001");
    expect(numeroSuivant("facture", 2026, ["FAC-2026-002", "FAC-2026-010", "FAC-2025-099"])).toBe(
      "FAC-2026-011"
    );
    expect(numeroSuivant("devis", 2026, ["FAC-2026-004", "DEV-2026-001"])).toBe("DEV-2026-002");
  });

  it("ignore les numéros saisis à la main dans un autre format", () => {
    expect(numeroSuivant("facture", 2026, ["2026-042", "FAC-2026-abc"])).toBe("FAC-2026-001");
  });
});

describe("WhatsApp", () => {
  it("accepte un téléphone international et le range sans espaces", () => {
    expect(telephoneFacultatif("+228 90 12 34 56")).toBe("+22890123456");
    expect(telephoneFacultatif("00228 90-12-34-56")).toBe("+22890123456");
    expect(telephoneFacultatif("")).toBeNull();
  });

  it("refuse un numéro sans indicatif de pays", () => {
    expect(() => telephoneFacultatif("90 12 34 56")).toThrow("format international");
  });

  it("affiche le numéro lisiblement", () => {
    expect(formaterTelephone("+22890123456")).toBe("+228 90 12 34 56");
    expect(formaterTelephone("+33639980000")).toBe("+33 6 39 98 00 00");
  });

  it("prépare un lien avec le message déjà écrit", () => {
    expect(lienWhatsApp("+22890123456", "Bonjour, facture n° 2")).toBe(
      "https://wa.me/22890123456?text=Bonjour%2C%20facture%20n%C2%B0%202"
    );
  });

  it("rappelle le reste à payer dans le message d'une facture réglée en partie", () => {
    const message = messageWhatsAppFacture({
      numero: "FAC-2026-003",
      montant: "300 000 FCFA",
      dateFacture: "01/12/2026",
      echeance: "31/12/2026",
      reglement: { dejaRegle: "100 000 FCFA", resteAPayer: "200 000 FCFA" },
      signature: "",
    });

    expect(message).toContain("facture n° FAC-2026-003");
    expect(message).toContain("Reste à payer : 200 000 FCFA");
    expect(message).toContain("Cordialement");
  });
});

describe("devis", () => {
  const DEVIS = {
    numero: "DEV-2026-001",
    objet: "Site <vitrine>",
    montant: "450 000 FCFA",
    valableJusquAu: "08/01/2027",
    signature: "Cordialement,\nKODE",
  };

  it("compose l'e-mail d'envoi sans laisser passer de balise", () => {
    const email = composerEmailDevis({ ...DEVIS, client: "Awa", entreprise: "KODE" });

    expect(email.sujet).toBe("KODE - Site <vitrine> (devis DEV-2026-001)");
    expect(email.html).toContain("Bonjour Awa,");
    expect(email.html).toContain("Site &lt;vitrine&gt;");
    expect(email.html).toContain("valable jusqu&#39;au 08/01/2027");
  });

  it("prépare le message WhatsApp", () => {
    expect(messageWhatsAppDevis(DEVIS)).toContain("devis n° DEV-2026-001 (Site <vitrine>)");
  });

  it("signale un devis sans réponse dont la validité est passée", () => {
    expect(estExpire({ statut: "envoye", valable_jusqu_au: "2026-12-01" }, "2026-12-09")).toBe(true);
    expect(estExpire({ statut: "accepte", valable_jusqu_au: "2026-12-01" }, "2026-12-09")).toBe(false);
    expect(estExpire({ statut: "brouillon", valable_jusqu_au: "2026-12-31" }, "2026-12-09")).toBe(false);
  });
});

describe("bilan d'un client", () => {
  const base = { brouillon: false, emise_le: "2026-10-01", payee_le: null };

  it("additionne le facturé, le payé et le reste dû, et repère les retards", () => {
    const bilan = bilanClient(
      [
        { ...base, id: "a", montant_ttc: 300000, statut: "payee", echeance: "2026-10-31", payee_le: "2026-10-21T10:00:00Z" },
        { ...base, id: "b", montant_ttc: 200000, statut: "en_attente", echeance: "2026-11-15" },
        { ...base, id: "c", montant_ttc: 100000, statut: "en_attente", echeance: "2026-12-31" },
        // Brouillon : pas encore dû
        { ...base, id: "d", montant_ttc: 999999, statut: "en_attente", echeance: "2026-12-31", brouillon: true },
      ],
      [
        { facture_id: "a", montant: 300000 },
        { facture_id: "b", montant: 50000 },
      ],
      "2026-12-09"
    );

    expect(bilan).toEqual({
      nombreFactures: 3,
      totalFacture: 600000,
      totalPaye: 350000,
      resteDu: 250000,
      dontEnRetard: 150000,
      nombreEnRetard: 1,
      delaiMoyenPaiement: 20,
    });
  });

  it("n'invente pas de délai de paiement quand rien n'est soldé", () => {
    expect(bilanClient([], [], "2026-12-09").delaiMoyenPaiement).toBeNull();
  });
});

describe("export pour le comptable", () => {
  const csv = composerExport(
    2026,
    [
      {
        paye_le: "2026-12-08",
        montant: 150000,
        mode_paiement: "mobile_money",
        facture: "FAC-2026-002",
        client: "SOULEYMANE ; Imayat",
      },
    ],
    [
      { payee_le: "2026-10-01", montant: 65596, categorie: "site", libelle: "=Nom de domaine" },
      { payee_le: "2026-12-06", montant: 100000, categorie: "versement", libelle: "Versement de décembre" },
    ]
  );
  const lignes = csv.replace("﻿", "").trim().split("\r\n");

  it("range les mouvements par date, dépenses en négatif, avec l'équivalent en euros", () => {
    expect(lignes[0]).toBe("Date;Type;Libellé;Catégorie;Client;Facture;Montant FCFA;Montant EUR");
    expect(lignes[1]).toContain("01/10/2026;Dépense;");
    expect(lignes[1]).toContain(";-65596;-100");
    expect(lignes[2]).toContain("06/12/2026;Versement personnel;");
    expect(lignes[3]).toContain("08/12/2026;Revenu;Paiement de la facture FAC-2026-002;Mobile money;");
  });

  it("protège les séparateurs et neutralise les formules", () => {
    expect(lignes[3]).toContain('"SOULEYMANE ; Imayat"');
    expect(lignes[1]).toContain("'=Nom de domaine");
  });

  it("termine par les totaux de l'année, versements à part", () => {
    expect(csv).toContain("Total des revenus 2026;;;;150000;");
    expect(csv).toContain("Total des dépenses 2026;;;;-65596;");
    expect(csv).toContain("Résultat 2026 (revenus − dépenses);;;;84404;");
    expect(csv).toContain("Versements personnels 2026;;;;-100000;");
  });

  it("commence par la marque qui fait reconnaître les accents à Excel", () => {
    expect(csv.charCodeAt(0)).toBe(0xfeff);
  });
});
