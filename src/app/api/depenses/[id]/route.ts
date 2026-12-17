import { reponseErreurBase, reponseIntrouvable, reponseNonConnecte } from "@/lib/reponses-api";
import { creerClientServeur } from "@/lib/supabase/server";
import { estUuid } from "@/lib/validation";

// Supprime une dépense : la Row Level Security garantit que c'est celle de l'utilisateur
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return reponseNonConnecte("supprimer une dépense");
  if (!estUuid(id)) return reponseIntrouvable("Dépense");

  try {
    const { data, error } = await supabase
      .from("depenses")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) throw error;
    if (!data) return reponseIntrouvable("Dépense");

    return Response.json({ message: "Dépense supprimée." });
  } catch (erreur) {
    return reponseErreurBase(erreur, "Erreur lors de la suppression de la dépense");
  }
}
