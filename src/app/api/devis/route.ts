import { COLONNES_DEVIS } from "@/lib/devis";
import { lireSaisieDocument, numeroAutomatique } from "@/lib/documents";
import { reponseErreurBase, reponseNonConnecte } from "@/lib/reponses-api";
import { creerClientServeur } from "@/lib/supabase/server";
import { lireCorps } from "@/lib/validation";

// Création d'un devis
export async function POST(request: Request) {
  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return reponseNonConnecte("créer un devis");
  }

  try {
    const corps = await lireCorps(request);
    const saisie = await lireSaisieDocument(supabase, corps, "devis");

    // Numéro automatique : en cas de collision (deux créations en même temps), le suivant est essayé
    for (let essai = 0; essai < 3; essai++) {
      const numero = saisie.numero ?? (await numeroAutomatique(supabase, "devis", saisie.emisLe));

      const { data, error } = await supabase
        .from("devis")
        .insert({
          client_id: saisie.client.id,
          numero,
          objet: saisie.objet,
          lignes: saisie.lignes,
          montant: saisie.total,
          emis_le: saisie.emisLe,
          valable_jusqu_au: saisie.limite,
        })
        .select(COLONNES_DEVIS)
        .single();

      if (!error) return Response.json(data, { status: 201 });
      if (error.code !== "23505" || saisie.numero) throw error;
    }

    throw new Error("Attribution du numéro de devis impossible.");
  } catch (erreur) {
    return reponseErreurBase(erreur, "Erreur lors de la création du devis", {
      doublon: "Un devis porte déjà ce numéro.",
    });
  }
}
