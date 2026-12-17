import { estTesteur, MESSAGE_ENVOI_TESTEUR } from "@/lib/acces";
import { aujourdhuiParis } from "@/lib/facture";
import { reponseIntrouvable, reponseNonConnecte } from "@/lib/reponses-api";
import { creerClientAdmin } from "@/lib/supabase/admin";
import { creerClientServeur } from "@/lib/supabase/server";
import { envoyerRappelsEcheance } from "@/lib/taches/envoyer-rappels";
import { estUuid } from "@/lib/validation";

export const maxDuration = 60;

// Rappel d'échéance envoyé à la demande : la facture et le RIB partent tout de suite au client
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return reponseNonConnecte("envoyer un rappel");
  if (estTesteur(user.email)) {
    return Response.json({ erreur: MESSAGE_ENVOI_TESTEUR }, { status: 403 });
  }
  if (!estUuid(id)) return reponseIntrouvable("Facture");

  // Avec la session de l'utilisateur : la Row Level Security garantit que la facture est la sienne
  const { data: facture } = await supabase.from("factures").select("id, numero").eq("id", id).maybeSingle();
  if (!facture) return reponseIntrouvable("Facture");

  try {
    const resultat = await envoyerRappelsEcheance(creerClientAdmin(), aujourdhuiParis(), {
      userId: user.id,
      factureId: id,
    });

    if (resultat.envoyes > 0) {
      return Response.json({ message: `Rappel envoyé pour la facture ${facture.numero}.` });
    }

    return Response.json(
      {
        erreur:
          resultat.erreurs > 0
            ? "L'envoi du rappel a échoué. Réessayez dans quelques instants."
            : (resultat.raison ?? "Aucun rappel à envoyer pour cette facture."),
      },
      { status: resultat.erreurs > 0 ? 502 : 400 }
    );
  } catch (erreur) {
    console.error("Rappel d'échéance impossible :", erreur);
    return Response.json(
      { erreur: "Le rappel n'a pas pu être envoyé. Vérifiez que le script 0007 a été exécuté dans Supabase." },
      { status: 500 }
    );
  }
}
