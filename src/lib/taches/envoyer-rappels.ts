import "server-only";
import { after } from "next/server";
import {
  envoyerRappels,
  type FiltreRappels,
  type ResultatRappels,
} from "@/lib/cas-usage/rappels-echeance";
import { creerDepotRappels } from "@/lib/depots/rappels-supabase";
import { envoyerEmail } from "@/lib/email";
import { aujourdhuiParis } from "@/lib/facture";
import { creerClientAdmin, type ClientAdmin } from "@/lib/supabase/admin";

export type { ResultatRappels };

// Branche le cas d'usage sur la base Supabase et la messagerie réelle
export function envoyerRappelsEcheance(
  supabase: ClientAdmin,
  aujourdhui: string,
  filtre: FiltreRappels = {}
): Promise<ResultatRappels> {
  return envoyerRappels(filtre, {
    depot: creerDepotRappels(supabase),
    envoyerEmail,
    aujourdhui,
    maintenant: () => new Date().toISOString(),
  });
}

// L'application tourne sur l'ordinateur de l'utilisateur, sans tâche planifiée : les rappels
// du jour partent quand il l'ouvre, après l'affichage de la page. Sans effet si rien n'est dû.
export function declencherRappelsEcheance(userId: string) {
  after(async () => {
    try {
      await envoyerRappelsEcheance(creerClientAdmin(), aujourdhuiParis(), { userId });
    } catch (erreur) {
      console.error("Envoi des rappels d'échéance impossible :", erreur);
    }
  });
}
