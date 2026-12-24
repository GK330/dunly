import "server-only";
import type { DepotRappels, FactureARappeler } from "@/lib/cas-usage/rappels-echeance";
import { lireParametres } from "@/lib/parametres";
import type { ClientAdmin } from "@/lib/supabase/admin";

// Traitement sans session : le client administrateur ne passe pas par la Row Level Security,
// d'où les filtres explicites sur l'utilisateur.
export function creerDepotRappels(supabase: ClientAdmin): DepotRappels {
  return {
    async facturesARappeler(filtre, echeances) {
      let requete = supabase
        .from("factures")
        .select(
          "id, user_id, numero, objet, montant_ttc, echeance, echeancier, fichier_chemin, rappel_echeance_envoye_le, clients(nom, email)"
        )
        .eq("statut", "en_attente")
        .eq("brouillon", false);

      if (filtre.factureId) {
        requete = requete.eq("id", filtre.factureId);
      } else {
        requete = requete.is("rappel_echeance_envoye_le", null).in("echeance", echeances);
      }
      if (filtre.userId) requete = requete.eq("user_id", filtre.userId);

      const { data, error } = await requete;
      if (error) throw error;

      return (data ?? []) as unknown as FactureARappeler[];
    },

    parametres(userId) {
      return lireParametres(supabase, userId);
    },

    async montantsRegles(factureId) {
      const { data } = await supabase.from("paiements").select("montant").eq("facture_id", factureId);
      return data ?? [];
    },

    async reserver(factureId, { maintenant, seulementSiJamaisEnvoye }) {
      let reservation = supabase
        .from("factures")
        .update({ rappel_echeance_envoye_le: maintenant })
        .eq("id", factureId);
      if (seulementSiJamaisEnvoye) reservation = reservation.is("rappel_echeance_envoye_le", null);

      const { data } = await reservation.select("id").maybeSingle();
      return data !== null;
    },

    async restaurer(factureId, precedent) {
      await supabase.from("factures").update({ rappel_echeance_envoye_le: precedent }).eq("id", factureId);
    },

    async telecharger(bucket, chemin) {
      const { data, error } = await supabase.storage.from(bucket).download(chemin);
      if (error || !data) throw new Error(`Fichier illisible (${chemin}) : ${error?.message}`);
      return Buffer.from(await data.arrayBuffer());
    },
  };
}
