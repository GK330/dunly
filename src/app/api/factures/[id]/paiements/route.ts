import {
  enregistrerPaiement,
  ErreurIntrouvable,
  supprimerPaiement,
} from "@/lib/cas-usage/paiements";
import { creerDepotPaiements } from "@/lib/depots/paiements-supabase";
import { aujourdhuiParis, formaterMontant, LIMITES } from "@/lib/facture";
import { estModePaiement } from "@/lib/recu";
import { reponseErreurBase, reponseIntrouvable, reponseNonConnecte } from "@/lib/reponses-api";
import { creerClientServeur } from "@/lib/supabase/server";
import { preparerRelanceImmediate } from "@/lib/tournee-relances";
import {
  dateObligatoire,
  ErreurValidation,
  estUuid,
  lireCorps,
  montantObligatoire,
} from "@/lib/validation";

type Contexte = { params: Promise<{ id: string }> };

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

    const resultat = await enregistrerPaiement(
      { factureId: id, montant, payeLe, modePaiement: corps.mode_paiement },
      {
        depot: creerDepotPaiements(supabase),
        aujourdhui: aujourdhuiParis(),
        maintenant: new Date().toISOString(),
        preparerRelance: preparerRelanceImmediate,
      }
    );

    return Response.json(
      {
        message: resultat.soldee
          ? "Paiement enregistré : la facture est entièrement réglée."
          : `Paiement enregistré. Reste à payer : ${formaterMontant(resultat.reste)}.`,
      },
      { status: 201 }
    );
  } catch (erreur) {
    if (erreur instanceof ErreurIntrouvable) return reponseIntrouvable(erreur.element);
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

    await supprimerPaiement(
      { factureId: id, paiementId: corps.paiementId },
      { depot: creerDepotPaiements(supabase), preparerRelance: preparerRelanceImmediate }
    );

    return Response.json({ message: "Paiement supprimé." });
  } catch (erreur) {
    if (erreur instanceof ErreurIntrouvable) return reponseIntrouvable(erreur.element);
    return reponseErreurBase(erreur, "Erreur lors de la suppression du paiement");
  }
}
