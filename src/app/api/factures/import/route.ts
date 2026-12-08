import { after } from "next/server";
import { estCheminPdfValide } from "@/lib/pdf";
import { reponseErreurBase, reponseNonConnecte } from "@/lib/reponses-api";
import { creerClientServeur } from "@/lib/supabase/server";
import { analyserFacture } from "@/lib/taches/analyser-facture";
import { lireCorps } from "@/lib/validation";

// La lecture par l'IA se poursuit après la réponse, avec ses nouvelles tentatives
export const maxDuration = 120;

// Import d'une facture PDF déjà déposée par le navigateur dans le bucket privé « factures »
export async function POST(request: Request) {
  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return reponseNonConnecte("importer une facture");
  }

  let cheminFichier: string;
  try {
    const corps = await lireCorps(request);

    // Le fichier doit se trouver dans le dossier de l'utilisateur : une clé fabriquée est refusée
    if (!estCheminPdfValide(corps.cheminFichier, user.id)) {
      return Response.json({ erreur: "Fichier invalide." }, { status: 400 });
    }

    cheminFichier = corps.cheminFichier;
  } catch (erreur) {
    return reponseErreurBase(erreur, "Erreur lors de la lecture de la demande d'import");
  }

  // Enregistrement d'un brouillon, avec le statut d'analyse « en cours »
  const { data: facture, error } = await supabase
    .from("factures")
    .insert({ brouillon: true, etat_analyse: "en_cours", fichier_chemin: cheminFichier })
    .select("id, etat_analyse")
    .single();

  if (error || !facture) {
    console.error("Erreur lors de l'enregistrement de l'import :", error);
    return Response.json(
      { erreur: "L'import n'a pas pu être enregistré. Réessayez plus tard." },
      { status: 500 }
    );
  }

  // Réponse immédiate : la lecture se fait en arrière-plan, la page se met à jour en temps réel
  after(() => analyserFacture(facture.id));

  return Response.json(facture, { status: 202 });
}
