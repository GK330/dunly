import "server-only";
import type { DepotEnvoiRelance } from "@/lib/cas-usage/envoi-relance";
import { chargerPiecesJointes } from "@/lib/charger-pieces-jointes";
import { chargerContexteRelance } from "@/lib/contexte-relance";
import type { ClientAdmin } from "@/lib/supabase/admin";

export function creerDepotEnvoiRelance(supabase: ClientAdmin): DepotEnvoiRelance {
  return {
    chargerContexte(relanceId) {
      return chargerContexteRelance(supabase, relanceId);
    },

    async annuler(relanceId, statutsAutorises) {
      await supabase
        .from("relances")
        .update({ statut: "annulee" })
        .eq("id", relanceId)
        .in("statut", statutsAutorises);
    },

    async reserver(relanceId, statutsAutorises, maintenant) {
      const { data } = await supabase
        .from("relances")
        .update({ statut: "envoyee", envoyee_le: maintenant })
        .eq("id", relanceId)
        .in("statut", statutsAutorises)
        .is("envoyee_le", null)
        .select("id")
        .maybeSingle();

      return data !== null;
    },

    async liberer(relanceId, statut) {
      await supabase.from("relances").update({ statut, envoyee_le: null }).eq("id", relanceId);
    },

    piecesJointes(relance, facture) {
      return chargerPiecesJointes(supabase, relance, facture);
    },
  };
}
