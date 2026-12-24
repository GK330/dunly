import "server-only";
import type { DepotPaiements } from "@/lib/cas-usage/paiements";
import type { ClientServeur } from "@/lib/supabase/server";

// Avec la session de l'utilisateur : la Row Level Security garantit que tout est à lui
export function creerDepotPaiements(supabase: ClientServeur): DepotPaiements {
  return {
    async trouverFacture(factureId) {
      const { data } = await supabase
        .from("factures")
        .select("id, montant_ttc, statut, brouillon, echeance, echeancier")
        .eq("id", factureId)
        .maybeSingle();

      return data;
    },

    async montantsRegles(factureId) {
      const { data, error } = await supabase
        .from("paiements")
        .select("montant")
        .eq("facture_id", factureId);

      if (error) throw error;
      return data ?? [];
    },

    async ajouterPaiement(saisie) {
      const { error } = await supabase.from("paiements").insert({
        facture_id: saisie.factureId,
        montant: saisie.montant,
        paye_le: saisie.payeLe,
        mode_paiement: saisie.modePaiement,
      });

      if (error) throw error;
    },

    async supprimerPaiement(factureId, paiementId) {
      const { data, error } = await supabase
        .from("paiements")
        .delete()
        .eq("id", paiementId)
        .eq("facture_id", factureId)
        .select("id")
        .maybeSingle();

      if (error) throw error;
      return data !== null;
    },

    async marquerFacturePayee(factureId, payeeLe) {
      const { error } = await supabase
        .from("factures")
        .update({ statut: "payee", payee_le: payeeLe })
        .eq("id", factureId);

      if (error) throw error;
    },

    async rouvrirFacture(factureId) {
      const { error } = await supabase
        .from("factures")
        .update({ statut: "en_attente", payee_le: null })
        .eq("id", factureId)
        .eq("statut", "payee");

      if (error) throw error;
    },

    async changerEcheance(factureId, echeance) {
      const { error } = await supabase
        .from("factures")
        .update({ echeance, rappel_echeance_envoye_le: null })
        .eq("id", factureId);

      if (error) throw error;
    },

    async annulerRelancesEnAttente(factureId) {
      const { error } = await supabase
        .from("relances")
        .update({ statut: "annulee" })
        .eq("facture_id", factureId)
        .in("statut", ["brouillon", "validee"]);

      if (error) throw error;
    },
  };
}
