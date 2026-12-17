import { estStatutDevis } from "@/lib/devis";
import { reponseErreurBase, reponseIntrouvable, reponseNonConnecte } from "@/lib/reponses-api";
import { creerClientServeur } from "@/lib/supabase/server";
import { ErreurValidation, estUuid, lireCorps } from "@/lib/validation";

type Contexte = { params: Promise<{ id: string }> };

// Changement de statut : envoyé (par WhatsApp ou remis en main propre), accepté, refusé…
export async function PATCH(request: Request, { params }: Contexte) {
  const { id } = await params;

  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return reponseNonConnecte("modifier un devis");
  if (!estUuid(id)) return reponseIntrouvable("Devis");

  try {
    const corps = await lireCorps(request);
    if (!estStatutDevis(corps.statut)) {
      throw new ErreurValidation("Statut invalide.");
    }

    const { data, error } = await supabase
      .from("devis")
      .update({
        statut: corps.statut,
        ...(corps.statut === "envoye" ? { envoye_le: new Date().toISOString() } : {}),
      })
      .eq("id", id)
      // Un devis déjà transformé en facture ne change plus de statut
      .is("facture_id", null)
      .select("id, statut")
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      throw new ErreurValidation("Ce devis ne peut plus être modifié.");
    }

    return Response.json(data);
  } catch (erreur) {
    return reponseErreurBase(erreur, "Erreur lors de la modification du devis");
  }
}

export async function DELETE(_request: Request, { params }: Contexte) {
  const { id } = await params;

  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return reponseNonConnecte("supprimer un devis");
  if (!estUuid(id)) return reponseIntrouvable("Devis");

  try {
    const { data, error } = await supabase.from("devis").delete().eq("id", id).select("id").maybeSingle();

    if (error) throw error;
    if (!data) return reponseIntrouvable("Devis");

    return Response.json({ message: "Devis supprimé." });
  } catch (erreur) {
    return reponseErreurBase(erreur, "Erreur lors de la suppression du devis");
  }
}
