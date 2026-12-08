import { describe, expect, it } from "vitest";
import { formaterMontant } from "@/lib/facture";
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

  it("compose l'e-mail avec le numéro du reçu, le mode de paiement et la signature", () => {
    const email = composerEmailRecu(DONNEES);

    expect(email.sujet).toBe("Reçu de paiement : facture n° 2026-042");
    expect(email.html).toContain("Reçu n° R-2026-0007");
    expect(email.html).toContain("Mobile money");
    expect(email.html).toContain("KODE Dev");
  });
});

describe("formaterMontant", () => {
  it("affiche les francs CFA sans centimes", () => {
    expect(formaterMontant(1250000).replace(/\s/g, " ")).toBe("1 250 000 FCFA");
    expect(formaterMontant(null)).toBe("—");
  });
});
