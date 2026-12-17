import { lireParametres } from "@/lib/parametres";
import { BUCKET_PIECES_JOINTES } from "@/lib/pieces-jointes";
import { cheminRib, TAILLE_MAX_RIB, TYPES_RIB } from "@/lib/rappel-echeance";
import { reponseErreurBase, reponseNonConnecte } from "@/lib/reponses-api";
import { creerClientServeur } from "@/lib/supabase/server";
import { ErreurValidation } from "@/lib/validation";

// Dépôt du RIB de l'entreprise : il sera joint aux rappels d'échéance
export async function POST(request: Request) {
  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return reponseNonConnecte("déposer votre RIB");

  try {
    let fichier: FormDataEntryValue | null;
    try {
      fichier = (await request.formData()).get("fichier");
    } catch {
      throw new ErreurValidation("Requête invalide ou fichier trop lourd.");
    }

    if (!(fichier instanceof File) || fichier.size === 0) {
      throw new ErreurValidation("Choisissez le fichier de votre RIB.");
    }
    if (!TYPES_RIB.includes(fichier.type)) {
      throw new ErreurValidation("Le RIB doit être un PDF ou une image (JPG, PNG).");
    }
    if (fichier.size > TAILLE_MAX_RIB) {
      throw new ErreurValidation("Le RIB ne doit pas dépasser 5 Mo.");
    }

    const ancien = (await lireParametres(supabase, user.id)).rib_chemin;
    const chemin = cheminRib(user.id, crypto.randomUUID());

    const { error: erreurDepot } = await supabase.storage
      .from(BUCKET_PIECES_JOINTES)
      .upload(chemin, fichier, { contentType: fichier.type });
    if (erreurDepot) throw erreurDepot;

    const { error } = await supabase.from("parametres").upsert({
      user_id: user.id,
      rib_chemin: chemin,
      rib_nom: fichier.name.slice(0, 150),
      rib_type: fichier.type,
      updated_at: new Date().toISOString(),
    });

    if (error) {
      await supabase.storage.from(BUCKET_PIECES_JOINTES).remove([chemin]);
      throw error;
    }

    if (ancien) await supabase.storage.from(BUCKET_PIECES_JOINTES).remove([ancien]);

    return Response.json({ message: "RIB enregistré." });
  } catch (erreur) {
    return reponseErreurBase(erreur, "Erreur lors du dépôt du RIB");
  }
}

export async function DELETE() {
  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return reponseNonConnecte("retirer votre RIB");

  try {
    const ancien = (await lireParametres(supabase, user.id)).rib_chemin;

    const { error } = await supabase
      .from("parametres")
      .update({ rib_chemin: null, rib_nom: null, rib_type: null, updated_at: new Date().toISOString() })
      .eq("user_id", user.id);
    if (error) throw error;

    if (ancien) await supabase.storage.from(BUCKET_PIECES_JOINTES).remove([ancien]);

    return Response.json({ message: "RIB retiré." });
  } catch (erreur) {
    return reponseErreurBase(erreur, "Erreur lors du retrait du RIB");
  }
}
