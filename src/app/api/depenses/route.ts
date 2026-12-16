import {
  COLONNES_DEPENSE,
  enFcfa,
  estCategorieDepense,
  estDeviseSaisie,
} from "@/lib/depenses";
import { aujourdhuiParis, LIMITES } from "@/lib/facture";
import { reponseErreurBase, reponseNonConnecte } from "@/lib/reponses-api";
import { creerClientServeur } from "@/lib/supabase/server";
import {
  dateObligatoire,
  ErreurValidation,
  lireCorps,
  montantObligatoire,
  texteObligatoire,
} from "@/lib/validation";

// Enregistre une dépense de l'entreprise ou un versement personnel
export async function POST(request: Request) {
  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return reponseNonConnecte("enregistrer une dépense");
  }

  try {
    const corps = await lireCorps(request);
    const libelle = texteObligatoire(corps.libelle, "Le libellé", 150);

    if (!estCategorieDepense(corps.categorie)) {
      throw new ErreurValidation("Catégorie inconnue.");
    }
    if (!estDeviseSaisie(corps.devise)) {
      throw new ErreurValidation("Devise inconnue.");
    }

    const payee_le = dateObligatoire(corps.payee_le, "La date");
    if (payee_le > aujourdhuiParis()) {
      throw new ErreurValidation("La date ne peut pas être dans le futur.");
    }

    // Saisi en francs CFA ou en euros, toujours enregistré en francs CFA
    const montant = enFcfa(montantObligatoire(corps.montant, LIMITES.montantMax), corps.devise);
    if (montant <= 0 || montant > LIMITES.montantMax) {
      throw new ErreurValidation("Le montant est trop petit ou trop grand.");
    }

    // Enregistrée au nom de l'utilisateur connecté : user_id est rempli par la base
    const { data, error } = await supabase
      .from("depenses")
      .insert({ libelle, categorie: corps.categorie, montant, payee_le })
      .select(COLONNES_DEPENSE)
      .single();

    if (error) throw error;

    return Response.json(data, { status: 201 });
  } catch (erreur) {
    return reponseErreurBase(erreur, "Erreur lors de l'enregistrement de la dépense");
  }
}
