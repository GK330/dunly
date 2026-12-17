import { estTesteur, MESSAGE_ENVOI_TESTEUR } from "@/lib/acces";
import { envoyerEmail } from "@/lib/email";
import { ErreurMessagerie } from "@/lib/messagerie";
import { composerEmailRecu, numeroRecuSuivant } from "@/lib/recu";
import { genererPdfRecu } from "@/lib/recu-pdf";
import {
  anneeDuPaiement,
  chargerPaiement,
  dernierNumeroRecu,
  donneesDuRecu,
  type PaiementCharge,
} from "@/lib/recu-serveur";
import { reponseErreurBase, reponseIntrouvable, reponseNonConnecte } from "@/lib/reponses-api";
import { creerClientServeur } from "@/lib/supabase/server";
import { ErreurValidation, estUuid } from "@/lib/validation";

export const maxDuration = 60;

type Contexte = { params: Promise<{ id: string }> };

// Aperçu du reçu en PDF, sans rien enregistrer ni envoyer
export async function GET(_request: Request, { params }: Contexte) {
  const { id } = await params;

  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return reponseNonConnecte("voir un reçu");
  if (!estUuid(id)) return reponseIntrouvable("Reçu");

  const charge = await chargerPaiement(supabase, id);
  if (!charge) return reponseIntrouvable("Reçu");

  // Tant que le reçu n'est pas envoyé, l'aperçu montre le numéro qu'il recevra
  const annee = anneeDuPaiement(charge.paiement);
  const numero =
    charge.paiement.recu_numero ?? numeroRecuSuivant(annee, await dernierNumeroRecu(supabase, annee));

  const pdf = await genererPdfRecu(await donneesDuRecu(supabase, charge, numero));

  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="recu-${numero}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}

// Envoi du reçu au client : le numéro est attribué, le PDF part en pièce jointe
export async function POST(_request: Request, { params }: Contexte) {
  const { id } = await params;

  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return reponseNonConnecte("envoyer un reçu");
  if (estTesteur(user.email)) {
    return Response.json({ erreur: MESSAGE_ENVOI_TESTEUR }, { status: 403 });
  }
  if (!estUuid(id)) return reponseIntrouvable("Reçu");

  let charge: PaiementCharge;
  let numero: string;

  try {
    const trouve = await chargerPaiement(supabase, id);
    if (!trouve) return reponseIntrouvable("Paiement");
    charge = trouve;

    if (!charge.facture.clients?.email) {
      throw new ErreurValidation("Ce client n'a pas d'adresse e-mail : ajoutez-la sur sa fiche.");
    }

    // Numéro attribué une seule fois. L'index unique refuse un doublon : on prend alors le suivant.
    numero = charge.paiement.recu_numero ?? "";
    for (let essai = 0; !numero && essai < 3; essai++) {
      const annee = anneeDuPaiement(charge.paiement);
      const candidat = numeroRecuSuivant(annee, await dernierNumeroRecu(supabase, annee));
      const { error } = await supabase
        .from("paiements")
        .update({ recu_numero: candidat })
        .eq("id", id)
        .is("recu_numero", null);

      if (!error) numero = candidat;
      else if (error.code !== "23505") throw error;
    }
    if (!numero) throw new Error("Attribution du numéro de reçu impossible.");
  } catch (erreur) {
    return reponseErreurBase(erreur, "Erreur lors de la préparation du reçu");
  }

  const destinataire = charge.facture.clients!.email!;

  try {
    const donnees = await donneesDuRecu(supabase, charge, numero);
    const pdf = await genererPdfRecu(donnees);
    const email = composerEmailRecu(donnees);

    await envoyerEmail({
      compte: user.id,
      destinataire,
      sujet: email.sujet,
      html: email.html,
      entreprise: { nom: donnees.emetteur, coordonnees: donnees.coordonnees },
      piecesJointes: [
        { nom: `recu-${numero}.pdf`, type: "application/pdf", contenu: Buffer.from(pdf) },
      ],
    });
  } catch (erreur) {
    console.error("Envoi du reçu impossible :", erreur);
    return Response.json(
      {
        erreur:
          erreur instanceof ErreurMessagerie
            ? erreur.message
            : "L'envoi du reçu a échoué. Réessayez dans quelques instants.",
      },
      { status: 502 }
    );
  }

  await supabase.from("paiements").update({ recu_envoye_le: new Date().toISOString() }).eq("id", id);

  return Response.json({ message: `Reçu ${numero} envoyé à ${destinataire}.` });
}
