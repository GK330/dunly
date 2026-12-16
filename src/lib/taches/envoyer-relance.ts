import "server-only";
import { envoyerRelancePrete, type ResultatEnvoi } from "@/lib/cas-usage/envoi-relance";
import { creerDepotEnvoiRelance } from "@/lib/depots/envoi-relance-supabase";
import { envoyerEmail } from "@/lib/email";
import { aujourdhuiParis } from "@/lib/facture";
import { adresseReponse } from "@/lib/messagerie";
import { creerClientAdmin } from "@/lib/supabase/admin";
import { attendreAvantNouvelleTentative } from "@/lib/taches/reessais";

export type { ResultatEnvoi };

// Branche le cas d'usage sur la base Supabase et la messagerie réelle.
// Traitement sans utilisateur connecté : client administrateur.
export function envoyerRelance(relanceId: string): Promise<ResultatEnvoi> {
  return envoyerRelancePrete(relanceId, {
    depot: creerDepotEnvoiRelance(creerClientAdmin()),
    envoyerEmail,
    adresseReponse,
    attendre: attendreAvantNouvelleTentative,
    aujourdhui: aujourdhuiParis(),
    maintenant: () => new Date().toISOString(),
  });
}
