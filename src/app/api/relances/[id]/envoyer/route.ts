import { estTesteur, MESSAGE_ENVOI_TESTEUR } from "@/lib/acces";
import { aujourdhuiParis } from "@/lib/facture";
import { reponseErreurBase, reponseIntrouvable, reponseNonConnecte } from "@/lib/reponses-api";
import { creerClientServeur } from "@/lib/supabase/server";
import { envoyerRelance } from "@/lib/taches/envoyer-relance";
import { ErreurValidation, estUuid } from "@/lib/validation";

export const maxDuration = 60;

// « Valider et envoyer maintenant » : l'utilisateur a relu la relance, elle part tout de suite
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return reponseNonConnecte("envoyer une relance");
  }
  if (estTesteur(user.email)) {
    return Response.json({ erreur: MESSAGE_ENVOI_TESTEUR }, { status: 403 });
  }

  if (!estUuid(id)) {
    return reponseIntrouvable("Relance");
  }

  try {
    // Validée et prévue aujourd'hui, avec la session de l'utilisateur : la RLS garantit
    // qu'il ne peut envoyer que ses propres relances, et seulement si leur texte est rédigé
    const { data, error } = await supabase
      .from("relances")
      .update({ statut: "validee", prevue_le: aujourdhuiParis() })
      .eq("id", id)
      .in("statut", ["brouillon", "validee"])
      .not("contenu", "is", null)
      .select("id")
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      throw new ErreurValidation("Cette relance ne peut plus être envoyée.");
    }
  } catch (erreur) {
    return reponseErreurBase(erreur, "Erreur lors de la validation de la relance");
  }

  // L'envoi revérifie la facture juste avant de partir, et son résultat est connu tout de suite
  let resultat: Awaited<ReturnType<typeof envoyerRelance>>;
  try {
    resultat = await envoyerRelance(id);
  } catch (erreur) {
    console.error("Erreur lors de l'envoi de la relance :", erreur);
    resultat = "erreur";
  }

  if (resultat === "envoyée") {
    return Response.json({ message: "Relance envoyée." });
  }

  if (resultat === "annulée") {
    return Response.json(
      {
        erreur:
          "La relance a été annulée : la facture n'est plus relançable (payée, en pause, arrêtée ou client sans adresse e-mail).",
      },
      { status: 409 }
    );
  }

  if (resultat === "ignoré") {
    return Response.json({ erreur: "Cette relance ne peut plus être envoyée." }, { status: 409 });
  }

  return Response.json(
    {
      erreur:
        "L'envoi a échoué. La relance reste validée : elle sera retentée lors de la prochaine tournée.",
    },
    { status: 502 }
  );
}
