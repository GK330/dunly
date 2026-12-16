import { aujourdhuiParis, formaterMontant, LIMITES } from "@/lib/facture";
import { calculerReglement } from "@/lib/paiements";
import { estModePaiement } from "@/lib/recu";
import { reponseErreurBase, reponseIntrouvable, reponseNonConnecte } from "@/lib/reponses-api";
import { creerClientServeur, type ClientServeur } from "@/lib/supabase/server";
import { preparerRelanceImmediate } from "@/lib/tournee-relances";
import {
  dateObligatoire,
  ErreurValidation,
  estUuid,
  lireCorps,
  montantObligatoire,
} from "@/lib/validation";

type Contexte = { params: Promise<{ id: string }> };

// Avec la session de l'utilisateur : la Row Level Security garantit que la facture est la sienne
async function chargerFacture(supabase: ClientServeur, id: string) {
  const { data: facture } = await supabase
    .from("factures")
    .select("id, montant_ttc, statut, brouillon")
    .eq("id", id)
    .maybeSingle();

  if (!facture) return null;

  const { data: paiements, error } = await supabase
    .from("paiements")
    .select("montant")
    .eq("facture_id", id);

  if (error) throw error;

  return { facture, reglement: calculerReglement(facture.montant_ttc, paiements ?? []) };
}

// Enregistre un paiement, total ou partiel. La facture passe en « payée » quand elle est soldée.
export async function POST(request: Request, { params }: Contexte) {
  const { id } = await params;

  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return reponseNonConnecte("enregistrer un paiement");
  if (!estUuid(id)) return reponseIntrouvable("Facture");

  try {
    const corps = await lireCorps(request);
    const montant = montantObligatoire(corps.montant, LIMITES.montantMax);
    const payeLe = dateObligatoire(corps.paye_le, "La date du paiement");

    if (!estModePaiement(corps.mode_paiement)) {
      throw new ErreurValidation("Choisissez le mode de paiement.");
    }
    if (payeLe > aujourdhuiParis()) {
      throw new ErreurValidation("La date du paiement ne peut pas être dans le futur.");
    }

    const contexte = await chargerFacture(supabase, id);
    if (!contexte) return reponseIntrouvable("Facture");
    const { facture, reglement } = contexte;

    if (facture.brouillon) {
      throw new ErreurValidation("Validez d'abord la facture avant d'enregistrer un paiement.");
    }
    if (reglement.soldee || facture.statut === "payee") {
      throw new ErreurValidation("Cette facture est déjà entièrement réglée.");
    }
    if (montant > reglement.reste) {
      throw new ErreurValidation(
        `Le montant dépasse le reste à payer (${formaterMontant(reglement.reste)}).`
      );
    }

    const { error } = await supabase
      .from("paiements")
      .insert({ facture_id: id, montant, paye_le: payeLe, mode_paiement: corps.mode_paiement });

    if (error) throw error;

    const soldee = montant === reglement.reste;

    if (soldee) {
      const { error: erreurFacture } = await supabase
        .from("factures")
        .update({ statut: "payee", payee_le: new Date().toISOString() })
        .eq("id", id);

      if (erreurFacture) throw erreurFacture;
    }

    // Tout paiement annule les relances en attente d'envoi : leur texte ne tient pas compte
    // du versement. Si un reste est dû et en retard, une nouvelle relance est préparée.
    const { error: erreurRelances } = await supabase
      .from("relances")
      .update({ statut: "annulee" })
      .eq("facture_id", id)
      .in("statut", ["brouillon", "validee"]);

    if (erreurRelances) throw erreurRelances;
    if (!soldee) preparerRelanceImmediate(id);

    return Response.json(
      {
        message: soldee
          ? "Paiement enregistré : la facture est entièrement réglée."
          : `Paiement enregistré. Reste à payer : ${formaterMontant(reglement.reste - montant)}.`,
      },
      { status: 201 }
    );
  } catch (erreur) {
    return reponseErreurBase(erreur, "Erreur lors de l'enregistrement du paiement");
  }
}

// Supprime un paiement saisi par erreur : la facture redevient en attente si elle n'est plus soldée
export async function DELETE(request: Request, { params }: Contexte) {
  const { id } = await params;

  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return reponseNonConnecte("supprimer un paiement");
  if (!estUuid(id)) return reponseIntrouvable("Facture");

  try {
    const corps = await lireCorps(request);
    if (!estUuid(corps.paiementId)) throw new ErreurValidation("Paiement invalide.");

    const { data, error } = await supabase
      .from("paiements")
      .delete()
      .eq("id", corps.paiementId)
      .eq("facture_id", id)
      .select("id")
      .maybeSingle();

    if (error) throw error;
    if (!data) return reponseIntrouvable("Paiement");

    const { error: erreurFacture } = await supabase
      .from("factures")
      .update({ statut: "en_attente", payee_le: null })
      .eq("id", id)
      .eq("statut", "payee");

    if (erreurFacture) throw erreurFacture;

    // Si la facture est en retard, sa relance revient
    preparerRelanceImmediate(id);

    return Response.json({ message: "Paiement supprimé." });
  } catch (erreur) {
    return reponseErreurBase(erreur, "Erreur lors de la suppression du paiement");
  }
}
