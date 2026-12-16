import {
  BUCKET_PIECES_JOINTES,
  estCheminPieceValide,
  NOMBRE_MAX_PIECES,
  TAILLE_MAX_PIECE,
} from "@/lib/pieces-jointes";
import { reponseErreurBase, reponseIntrouvable, reponseNonConnecte } from "@/lib/reponses-api";
import { creerClientServeur, type ClientServeur } from "@/lib/supabase/server";
import { ErreurValidation, estUuid, lireCorps } from "@/lib/validation";

type Contexte = { params: Promise<{ id: string }> };

// Les documents ne se modifient que tant que la relance n'est ni envoyée ni annulée.
// Avec la session de l'utilisateur : la Row Level Security garantit que la relance est la sienne.
async function relanceModifiable(supabase: ClientServeur, id: string): Promise<boolean> {
  const { data } = await supabase
    .from("relances")
    .select("id")
    .eq("id", id)
    .in("statut", ["brouillon", "validee"])
    .maybeSingle();

  return data !== null;
}

// Enregistre un document déjà déposé par le navigateur dans le bucket privé « pieces-jointes »
export async function POST(request: Request, { params }: Contexte) {
  const { id } = await params;

  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return reponseNonConnecte("joindre un document");
  if (!estUuid(id)) return reponseIntrouvable("Relance");

  try {
    const corps = await lireCorps(request);

    // Le fichier doit se trouver dans le dossier de l'utilisateur et de cette relance
    if (!estCheminPieceValide(corps.chemin, user.id, id)) {
      throw new ErreurValidation("Fichier invalide.");
    }

    const nom = typeof corps.nom === "string" ? corps.nom.trim().slice(0, 150) : "";
    const type = typeof corps.type === "string" ? corps.type.slice(0, 100) : "";
    const taille = Number(corps.taille);

    if (!nom || !Number.isInteger(taille) || taille <= 0 || taille > TAILLE_MAX_PIECE) {
      throw new ErreurValidation("Le document doit avoir un nom et peser 10 Mo au maximum.");
    }

    const abandonner = async (message: string) => {
      // Le fichier déjà déposé ne sera pas joint : il ne reste pas dans le stockage
      await supabase.storage.from(BUCKET_PIECES_JOINTES).remove([corps.chemin as string]);
      throw new ErreurValidation(message);
    };

    if (!(await relanceModifiable(supabase, id))) {
      await abandonner("Cette relance n'est plus modifiable.");
    }

    const { count } = await supabase
      .from("pieces_jointes")
      .select("id", { count: "exact", head: true })
      .eq("relance_id", id);

    if ((count ?? 0) >= NOMBRE_MAX_PIECES) {
      await abandonner(`Une relance accepte ${NOMBRE_MAX_PIECES} documents au maximum.`);
    }

    const { data, error } = await supabase
      .from("pieces_jointes")
      .insert({
        relance_id: id,
        nom,
        type: type || "application/octet-stream",
        taille,
        chemin: corps.chemin,
      })
      .select("id, nom, type, taille")
      .single();

    if (error) throw error;

    return Response.json(data, { status: 201 });
  } catch (erreur) {
    return reponseErreurBase(erreur, "Erreur lors de l'ajout du document");
  }
}

// Joindre ou non la facture d'origine (PDF) à la relance
export async function PATCH(request: Request, { params }: Contexte) {
  const { id } = await params;

  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return reponseNonConnecte("modifier une relance");
  if (!estUuid(id)) return reponseIntrouvable("Relance");

  try {
    const corps = await lireCorps(request);
    if (typeof corps.joindre_facture !== "boolean") {
      throw new ErreurValidation("Réglage invalide.");
    }

    const { data, error } = await supabase
      .from("relances")
      .update({ joindre_facture: corps.joindre_facture })
      .eq("id", id)
      .in("statut", ["brouillon", "validee"])
      .select("id")
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new ErreurValidation("Cette relance n'est plus modifiable.");

    return Response.json({ enregistre: true });
  } catch (erreur) {
    return reponseErreurBase(erreur, "Erreur lors de la modification de la relance");
  }
}

// Retire un document de la relance et le supprime du stockage
export async function DELETE(request: Request, { params }: Contexte) {
  const { id } = await params;

  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return reponseNonConnecte("retirer un document");
  if (!estUuid(id)) return reponseIntrouvable("Relance");

  try {
    const corps = await lireCorps(request);
    if (!estUuid(corps.pieceId)) throw new ErreurValidation("Document invalide.");

    if (!(await relanceModifiable(supabase, id))) {
      throw new ErreurValidation("Cette relance n'est plus modifiable.");
    }

    const { data, error } = await supabase
      .from("pieces_jointes")
      .delete()
      .eq("id", corps.pieceId)
      .eq("relance_id", id)
      .select("chemin")
      .maybeSingle();

    if (error) throw error;
    if (!data) return reponseIntrouvable("Document");

    await supabase.storage.from(BUCKET_PIECES_JOINTES).remove([data.chemin]);

    return Response.json({ message: "Document retiré." });
  } catch (erreur) {
    return reponseErreurBase(erreur, "Erreur lors du retrait du document");
  }
}
