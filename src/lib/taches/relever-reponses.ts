import "server-only";
import { listerReponsesRecues } from "@/lib/messagerie";
import type { ClientAdmin } from "@/lib/supabase/admin";
import { traiterReponse } from "@/lib/taches/traiter-reponse";

const CORPS_MAX = 20000;
// Chaque relève relit la dernière semaine : un message déjà enregistré est ignoré (identifiant unique)
const PERIODE_MS = 7 * 24 * 3600 * 1000;

// Lit la boîte de réception Gmail et enregistre les réponses des clients aux relances.
// Une réponse est reconnue par son adresse de destination, propre à chaque relance.
// Avec userId, seules les réponses aux relances de cet utilisateur sont enregistrées.
export async function releverReponses(supabase: ClientAdmin, userId?: string) {
  const messages = await listerReponsesRecues(new Date(Date.now() - PERIODE_MS));
  if (messages.length === 0) return { nouvelles: 0 };

  let requete = supabase
    .from("relances")
    .select("id, user_id, facture_id")
    .in("id", [...new Set(messages.map((message) => message.relanceId))]);

  if (userId) requete = requete.eq("user_id", userId);

  const { data: relances, error } = await requete;
  if (error) throw error;

  let nouvelles = 0;

  for (const message of messages) {
    const relance = (relances ?? []).find((r) => r.id === message.relanceId);
    if (!relance) continue;

    const { data: reponse, error: erreurInsertion } = await supabase
      .from("reponses_clients")
      .insert({
        user_id: relance.user_id,
        facture_id: relance.facture_id,
        relance_id: relance.id,
        expediteur: message.expediteur.slice(0, 320),
        sujet: message.sujet?.slice(0, 500) ?? null,
        corps: message.texte.trim().slice(0, CORPS_MAX) || "(message vide)",
        email_id: message.identifiant,
        recue_le: message.recuLe,
      })
      .select("id")
      .single();

    if (erreurInsertion) {
      // Idempotence : un message déjà enregistré lors d'une relève précédente
      if (erreurInsertion.code !== "23505") throw erreurInsertion;
      continue;
    }

    await traiterReponse(reponse.id);
    nouvelles++;
  }

  return { nouvelles };
}
