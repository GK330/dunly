import { aujourdhuiParis } from "@/lib/facture";
import { creerClientAdmin } from "@/lib/supabase/admin";
import { envoyerRappelsEcheance } from "@/lib/taches/envoyer-rappels";
import { releverReponses } from "@/lib/taches/relever-reponses";
import { envoyerResumesDuMatin } from "@/lib/taches/telegram";
import {
  classerReponsesEnAttente,
  envoyerRelancesDues,
  preparerRelances,
  redigerRelancesEnAttente,
} from "@/lib/tournee-relances";

export const maxDuration = 300;

// Tournée quotidienne, appelée par la tâche planifiée de Vercel (vercel.json).
// Vercel joint automatiquement « Authorization: Bearer <CRON_SECRET> » : tout autre appel est refusé.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;

  if (!secret) {
    console.error("CRON_SECRET n'est pas définie : tournée refusée.");
    return Response.json({ erreur: "Configuration incomplète." }, { status: 500 });
  }

  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ erreur: "Accès refusé." }, { status: 401 });
  }

  // Aucune session : client administrateur
  const supabase = creerClientAdmin();
  const aujourdhui = aujourdhuiParis();

  try {
    // Les étapes déjà faites ne sont pas refaites si la tournée tourne deux fois (idempotence)
    const reprises = await redigerRelancesEnAttente(supabase);
    const preparation = await preparerRelances(supabase, aujourdhui);
    const envois = await envoyerRelancesDues(supabase, aujourdhui);
    // Une boîte Gmail injoignable ne doit pas empêcher le reste de la tournée
    let releve = { nouvelles: 0 };
    try {
      releve = await releverReponses(supabase);
    } catch (erreur) {
      console.error("Relève de la boîte Gmail impossible :", erreur);
    }
    const reponses = await classerReponsesEnAttente(supabase);

    // Rappels d'échéance : une base sans le script 0007 ne doit pas faire échouer la tournée
    let rappels = { envoyes: 0, erreurs: 0 };
    try {
      rappels = await envoyerRappelsEcheance(supabase, aujourdhui);
    } catch (erreur) {
      console.error("Envoi des rappels d'échéance impossible :", erreur);
    }

    // Point du matin sur Telegram, en dernier : il tient compte de tout ce qui précède
    let resumes = { resumesEnvoyes: 0 };
    try {
      resumes = await envoyerResumesDuMatin(supabase, aujourdhui);
    } catch (erreur) {
      console.error("Envoi des résumés Telegram impossible :", erreur);
    }

    return Response.json({
      aujourdhui,
      ...reprises,
      ...preparation,
      ...envois,
      reponsesRecues: releve.nouvelles,
      ...reponses,
      rappelsEnvoyes: rappels.envoyes,
      ...resumes,
    });
  } catch (erreur) {
    console.error("Échec de la tournée des relances :", erreur);
    return Response.json({ erreur: "La tournée a échoué." }, { status: 500 });
  }
}
