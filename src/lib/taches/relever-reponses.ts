import "server-only";
import { listerReponsesRecues } from "@/lib/messagerie";
import {
  normaliserAdresse,
  rattacherReponse,
  type FactureDuClient,
  type RelanceConnue,
} from "@/lib/rattachement-reponse";
import type { ClientAdmin } from "@/lib/supabase/admin";
import { traiterReponse } from "@/lib/taches/traiter-reponse";

const CORPS_MAX = 20000;
const JOUR_MS = 24 * 3600 * 1000;
// Chaque relève relit la dernière semaine : un message déjà enregistré est ignoré (identifiant unique)
const PERIODE_MS = 7 * JOUR_MS;

// Lit la boîte de réception Gmail et enregistre les e-mails des clients (ADR-0016) :
// réponses aux relances, reconnues par leur adresse de destination, et tout e-mail venant
// de l'adresse d'un client connu, rattaché à la facture citée dans le sujet ou à sa dernière facture.
// Avec userId, seuls les e-mails destinés à cet utilisateur sont enregistrés.
export async function releverReponses(supabase: ClientAdmin, userId?: string) {
  const depuis = new Date(Date.now() - PERIODE_MS);

  // 1. Adresses des clients connus
  let requeteClients = supabase.from("clients").select("id, user_id, email").not("email", "is", null);
  if (userId) requeteClients = requeteClients.eq("user_id", userId);

  const { data: clients, error: erreurClients } = await requeteClients;
  if (erreurClients) throw erreurClients;

  const clientsParAdresse = new Map<string, string[]>();
  for (const client of clients ?? []) {
    const adresse = normaliserAdresse(client.email ?? "");
    if (!adresse) continue;
    clientsParAdresse.set(adresse, [...(clientsParAdresse.get(adresse) ?? []), client.id]);
  }

  // 2. Messages déjà enregistrés : ils ne sont pas relus
  const { data: connus, error: erreurConnus } = await supabase
    .from("reponses_clients")
    .select("email_id")
    .gte("recue_le", new Date(depuis.getTime() - JOUR_MS).toISOString())
    .not("email_id", "is", null);
  if (erreurConnus) throw erreurConnus;

  const messages = await listerReponsesRecues(depuis, {
    expediteurs: new Set(clientsParAdresse.keys()),
    dejaEnregistres: new Set((connus ?? []).map((reponse) => reponse.email_id as string)),
  });
  if (messages.length === 0) return { nouvelles: 0 };

  // 3. Relances et factures auxquelles rattacher ces messages
  const relanceIds = [...new Set(messages.map((message) => message.relanceId).filter((id): id is string => !!id))];
  let relances: RelanceConnue[] = [];
  if (relanceIds.length > 0) {
    let requete = supabase.from("relances").select("id, user_id, facture_id").in("id", relanceIds);
    if (userId) requete = requete.eq("user_id", userId);

    const { data, error } = await requete;
    if (error) throw error;
    relances = data ?? [];
  }

  const clientIds = [
    ...new Set(messages.flatMap((message) => clientsParAdresse.get(normaliserAdresse(message.expediteur)) ?? [])),
  ];
  let factures: (FactureDuClient & { client_id: string })[] = [];
  if (clientIds.length > 0) {
    const { data, error } = await supabase
      .from("factures")
      .select("id, user_id, client_id, numero, statut, emise_le, created_at")
      .in("client_id", clientIds)
      .eq("brouillon", false);
    if (error) throw error;
    factures = data ?? [];
  }

  let nouvelles = 0;

  for (const message of messages) {
    const relance = relances.find((r) => r.id === message.relanceId) ?? null;
    const clientsDeLExpediteur = clientsParAdresse.get(normaliserAdresse(message.expediteur)) ?? [];
    const rattachement = rattacherReponse(
      message.sujet,
      relance,
      factures.filter((facture) => clientsDeLExpediteur.includes(facture.client_id))
    );
    if (!rattachement) continue;

    const { data: reponse, error: erreurInsertion } = await supabase
      .from("reponses_clients")
      .insert({
        ...rattachement,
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
