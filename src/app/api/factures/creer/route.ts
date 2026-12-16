import { creerFactureAvecPdf, lireSaisieDocument } from "@/lib/documents";
import { reponseErreurBase, reponseNonConnecte } from "@/lib/reponses-api";
import { creerClientServeur } from "@/lib/supabase/server";
import { preparerRelanceImmediate } from "@/lib/tournee-relances";
import { lireCorps } from "@/lib/validation";

export const maxDuration = 60;

// Création d'une facture dans l'application : lignes, total calculé, PDF fabriqué et rangé
export async function POST(request: Request) {
  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return reponseNonConnecte("créer une facture");
  }

  try {
    const corps = await lireCorps(request);
    const saisie = await lireSaisieDocument(supabase, corps, "facture");
    const facture = await creerFactureAvecPdf(supabase, user.id, saisie);

    // Facture déjà en retard : sa relance est préparée tout de suite
    preparerRelanceImmediate(facture.id);

    return Response.json(facture, { status: 201 });
  } catch (erreur) {
    return reponseErreurBase(erreur, "Erreur lors de la création de la facture", {
      doublon: "Une facture porte déjà ce numéro.",
    });
  }
}
