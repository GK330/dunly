import { chargerDevis, saisieDepuisDevis } from "@/lib/devis-serveur";
import { creerFactureAvecPdf } from "@/lib/documents";
import { ajouterJours, aujourdhuiParis } from "@/lib/facture";
import { reponseErreurBase, reponseIntrouvable, reponseNonConnecte } from "@/lib/reponses-api";
import { creerClientServeur } from "@/lib/supabase/server";
import { ErreurValidation, estUuid } from "@/lib/validation";

export const maxDuration = 60;

// Délai de paiement d'une facture née d'un devis
const DELAI_PAIEMENT_JOURS = 30;

// Le client a accepté : le devis devient une facture, avec les mêmes lignes
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return reponseNonConnecte("transformer un devis en facture");
  if (!estUuid(id)) return reponseIntrouvable("Devis");

  try {
    const charge = await chargerDevis(supabase, id);
    if (!charge) return reponseIntrouvable("Devis");

    if (charge.devis.facture_id) {
      throw new ErreurValidation("Ce devis a déjà été transformé en facture.");
    }

    // La facture est émise aujourd'hui, avec son propre numéro
    const aujourdhui = aujourdhuiParis();
    const facture = await creerFactureAvecPdf(supabase, user.id, {
      ...saisieDepuisDevis(charge),
      numero: null,
      emisLe: aujourdhui,
      limite: ajouterJours(aujourdhui, DELAI_PAIEMENT_JOURS),
    });

    await supabase.from("devis").update({ statut: "accepte", facture_id: facture.id }).eq("id", id);

    return Response.json({ id: facture.id, message: `Facture ${facture.numero} créée.` }, { status: 201 });
  } catch (erreur) {
    return reponseErreurBase(erreur, "Erreur lors de la création de la facture");
  }
}
