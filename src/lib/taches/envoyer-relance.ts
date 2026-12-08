import "server-only";
import { chargerContexteRelance, composerRelance, estRelancable } from "@/lib/contexte-relance";
import { envoyerEmail } from "@/lib/email";
import { aujourdhuiParis } from "@/lib/facture";
import { adresseReponse } from "@/lib/messagerie";
import type { StatutRelance } from "@/lib/relances";
import { creerClientAdmin } from "@/lib/supabase/admin";
import { attendreAvantNouvelleTentative } from "@/lib/taches/reessais";

export type ResultatEnvoi = "envoyée" | "annulée" | "ignoré" | "erreur";

const TENTATIVES_ENVOI = 2;

// Envoie une relance au client. Ne lève jamais d'erreur liée à l'envoi :
// en cas d'échec, la relance retrouve son statut et la tournée suivante la reprendra.
export async function envoyerRelance(relanceId: string): Promise<ResultatEnvoi> {
  // Traitement sans utilisateur connecté : client administrateur
  const supabase = creerClientAdmin();
  const contexte = await chargerContexteRelance(supabase, relanceId);
  if (!contexte) return "ignoré";

  const { relance, facture, parametres } = contexte;
  const aujourdhui = aujourdhuiParis();

  // Avec la validation activée, seule une relance validée par l'utilisateur peut partir
  const autorises: StatutRelance[] = parametres.validation_relances
    ? ["validee"]
    : ["validee", "brouillon"];

  if (
    !autorises.includes(relance.statut) ||
    relance.envoyee_le !== null ||
    !relance.contenu ||
    relance.prevue_le > aujourdhui
  ) {
    return "ignoré";
  }

  // Dernière vérification juste avant l'envoi : payée, en pause ou arrêtée entre-temps ?
  const destinataire = facture.clients?.email;
  if (!estRelancable(facture, aujourdhui) || !destinataire) {
    await supabase
      .from("relances")
      .update({ statut: "annulee" })
      .eq("id", relance.id)
      .in("statut", autorises);
    return "annulée";
  }

  // Réservation : un seul traitement peut faire passer la relance à « envoyée ».
  // Si deux envois sont lancés en même temps, le second ne trouve plus rien à envoyer.
  const { data: reservee } = await supabase
    .from("relances")
    .update({ statut: "envoyee", envoyee_le: new Date().toISOString() })
    .eq("id", relance.id)
    .in("statut", autorises)
    .is("envoyee_le", null)
    .select("id")
    .maybeSingle();

  if (!reservee) return "ignoré";

  const email = composerRelance(contexte);

  for (let tentative = 1; tentative <= TENTATIVES_ENVOI; tentative++) {
    try {
      await envoyerEmail({
        destinataire,
        sujet: email.sujet,
        html: email.html,
        // Adresse de réponse propre à cette relance : la réponse du client sera rattachée à sa facture
        repondreA: adresseReponse(relance.id),
      });

      return "envoyée";
    } catch (erreur) {
      console.error(`Échec de l'envoi de la relance (tentative ${tentative}) :`, erreur);
      if (tentative < TENTATIVES_ENVOI) await attendreAvantNouvelleTentative(tentative);
    }
  }

  // L'e-mail n'est pas parti : la relance retrouve son statut, la prochaine tournée la reprendra
  await supabase
    .from("relances")
    .update({ statut: relance.statut, envoyee_le: null })
    .eq("id", relance.id);

  return "erreur";
}
