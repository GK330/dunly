import { refuserTacheNonAutorisee } from "@/lib/secret-taches";
import { creerClientAdmin } from "@/lib/supabase/admin";
import { releverReponses } from "@/lib/taches/relever-reponses";
import { classerReponsesEnAttente } from "@/lib/tournee-relances";

export const maxDuration = 120;

// Relève des réponses des clients, appelée toutes les 10 minutes par GitHub Actions
// (.github/workflows/releve-reponses.yml), avec le même secret que la tournée (ADR-0016).
export async function GET(request: Request) {
  const refus = refuserTacheNonAutorisee(request, "relève");
  if (refus) return refus;

  // Aucune session : client administrateur
  const supabase = creerClientAdmin();

  try {
    const releve = await releverReponses(supabase);
    // Rattrapage : une réponse dont la classification avait échoué est reprise
    const reponses = await classerReponsesEnAttente(supabase);

    return Response.json({ reponsesRecues: releve.nouvelles, ...reponses });
  } catch (erreur) {
    console.error("Échec de la relève des réponses :", erreur);
    return Response.json({ erreur: "La relève a échoué." }, { status: 500 });
  }
}
