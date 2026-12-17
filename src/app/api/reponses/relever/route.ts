import { estTesteur, MESSAGE_RELEVE_TESTEUR } from "@/lib/acces";
import { ErreurMessagerie } from "@/lib/messagerie";
import { reponseNonConnecte } from "@/lib/reponses-api";
import { creerClientAdmin } from "@/lib/supabase/admin";
import { creerClientServeur } from "@/lib/supabase/server";
import { releverReponses } from "@/lib/taches/relever-reponses";

export const maxDuration = 120;

// « Relever les réponses maintenant » : lit la boîte Gmail sans attendre la tournée du lendemain
export async function POST() {
  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return reponseNonConnecte("relever les réponses");
  }
  if (estTesteur(user.email)) {
    return Response.json({ erreur: MESSAGE_RELEVE_TESTEUR }, { status: 403 });
  }

  try {
    // Les réponses sont enregistrées par le serveur : client administrateur, filtré par utilisateur
    const resultat = await releverReponses(creerClientAdmin(), user.id);

    return Response.json({
      message:
        resultat.nouvelles === 0
          ? "Aucune nouvelle réponse."
          : `${resultat.nouvelles} nouvelle(s) réponse(s) enregistrée(s).`,
    });
  } catch (erreur) {
    console.error("Relève des réponses impossible :", erreur);
    return Response.json(
      {
        erreur:
          erreur instanceof ErreurMessagerie
            ? erreur.message
            : "La relève des réponses a échoué. Réessayez dans quelques instants.",
      },
      { status: 502 }
    );
  }
}
