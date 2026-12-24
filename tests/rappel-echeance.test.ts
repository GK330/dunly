import { describe, expect, it } from "vitest";
import { cheminRib, composerRappelEcheance, estJourDuRappel, type DonneesRappel } from "@/lib/rappel-echeance";

const RAPPEL: DonneesRappel = {
  client: "Mme <Souleymane>",
  entreprise: "KODE",
  numero: "FAC-2026-002",
  objet: "Boutique en ligne",
  montant: "300 000 FCFA",
  echeance: "15/12/2026",
  quand: "demain",
  reglement: null,
  avecFacture: true,
  avecRib: true,
  signature: "Cordialement,\nLe service client KODE",
};

describe("rappel d'échéance", () => {
  it("part la veille de l'échéance, ou le jour même si la veille a été manquée", () => {
    expect(estJourDuRappel("2026-12-15", "2026-12-14", "2026-12-15")).toBe(true);
    expect(estJourDuRappel("2026-12-14", "2026-12-14", "2026-12-15")).toBe(true);
    expect(estJourDuRappel("2026-12-16", "2026-12-14", "2026-12-15")).toBe(false);
    expect(estJourDuRappel("2026-12-13", "2026-12-14", "2026-12-15")).toBe(false);
  });

  it("s'adresse au client, rappelle l'échéance et annonce la facture et le RIB", () => {
    const email = composerRappelEcheance(RAPPEL);

    expect(email.sujet).toBe("KODE - échéance de la facture FAC-2026-002");
    expect(email.html).toContain("Bonjour Mme &lt;Souleymane&gt;,");
    expect(email.html).toContain("pour « Boutique en ligne », d&#39;un montant de 300 000 FCFA, arrive à échéance demain, le 15/12/2026.");
    expect(email.html).toContain("la facture et notre RIB");
    expect(email.html).not.toContain("déjà réglé");
  });

  it("s'adapte au jour de l'envoi, à un acompte et à l'absence de RIB", () => {
    const email = composerRappelEcheance({
      ...RAPPEL,
      quand: "aujourdhui",
      avecRib: false,
      reglement: { dejaRegle: "150 000 FCFA", resteAPayer: "150 000 FCFA" },
    });

    expect(email.html).toContain("arrive à échéance aujourd&#39;hui");
    expect(email.html).toContain("Vous avez déjà réglé 150 000 FCFA : il reste 150 000 FCFA à payer.");
    expect(email.html).not.toContain("RIB");
    expect(email.html).toContain("la facture en pièce jointe");
  });

  it("range le RIB dans le dossier de l'utilisateur", () => {
    expect(cheminRib("abc", "123")).toBe("abc/rib/123");
  });
});

describe("rappel d'une échéance parmi plusieurs", () => {
  it("donne le rang de l'échéance et son montant, puis le total de la facture", () => {
    const email = composerRappelEcheance({
      ...RAPPEL,
      montant: "56 250 FCFA",
      echeance: "25/12/2026",
      reglement: { dejaRegle: "28 000 FCFA", resteAPayer: "28 250 FCFA" },
      tranche: { rang: 2, nombre: 2, aRegler: "28 250 FCFA" },
    });

    expect(email.html).toContain(
      "l&#39;échéance 2 sur 2 de la facture FAC-2026-002 pour « Boutique en ligne » tombe demain, le 25/12/2026, avec 28 250 FCFA à régler."
    );
    expect(email.html).toContain("Montant total de la facture : 56 250 FCFA, dont 28 000 FCFA déjà réglés.");
    expect(email.html).not.toContain("il reste");
  });
});
