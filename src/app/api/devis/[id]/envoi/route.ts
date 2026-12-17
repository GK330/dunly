import { estTesteur, MESSAGE_ENVOI_TESTEUR } from "@/lib/acces";
import { composerEmailDevis } from "@/lib/devis";
import { chargerDevis, saisieDepuisDevis, type DevisCharge } from "@/lib/devis-serveur";
import { pdfDuDocument } from "@/lib/documents";
import { envoyerEmail } from "@/lib/email";
import { formaterDate, formaterMontant } from "@/lib/facture";
import { ErreurMessagerie } from "@/lib/messagerie";
import { lireParametres, signatureRelances } from "@/lib/parametres";
import { reponseErreurBase, reponseIntrouvable, reponseNonConnecte } from "@/lib/reponses-api";
import { creerClientServeur } from "@/lib/supabase/server";
import { ErreurValidation, estUuid } from "@/lib/validation";

export const maxDuration = 60;

// Envoi du devis au client par e-mail, avec son PDF en pièce jointe
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return reponseNonConnecte("envoyer un devis");
  if (estTesteur(user.email)) {
    return Response.json({ erreur: MESSAGE_ENVOI_TESTEUR }, { status: 403 });
  }
  if (!estUuid(id)) return reponseIntrouvable("Devis");

  let charge: DevisCharge;
  let destinataire: string;

  try {
    const trouve = await chargerDevis(supabase, id);
    if (!trouve) return reponseIntrouvable("Devis");
    charge = trouve;

    if (!charge.client.email) {
      throw new ErreurValidation("Ce client n'a pas d'adresse e-mail : ajoutez-la sur sa fiche.");
    }
    destinataire = charge.client.email;
  } catch (erreur) {
    return reponseErreurBase(erreur, "Erreur lors de la préparation de l'envoi");
  }

  const { devis } = charge;

  try {
    const parametres = await lireParametres(supabase, user.id);
    const pdf = await pdfDuDocument(supabase, user.id, "devis", saisieDepuisDevis(charge), devis.numero);

    const email = composerEmailDevis({
      numero: devis.numero,
      objet: devis.objet,
      montant: formaterMontant(devis.montant),
      valableJusquAu: formaterDate(devis.valable_jusqu_au),
      signature: signatureRelances(parametres),
      client: charge.client.nom,
      entreprise: parametres.nom_affiche,
    });

    await envoyerEmail({
      compte: user.id,
      destinataire,
      sujet: email.sujet,
      html: email.html,
      piecesJointes: [
        {
          nom: `devis-${devis.numero.replace(/[^\w.-]+/g, "_")}.pdf`,
          type: "application/pdf",
          contenu: Buffer.from(pdf),
        },
      ],
      entreprise: { nom: parametres.nom_affiche, coordonnees: parametres.coordonnees },
    });
  } catch (erreur) {
    console.error("Envoi du devis impossible :", erreur);
    return Response.json(
      {
        erreur:
          erreur instanceof ErreurMessagerie
            ? erreur.message
            : "L'envoi du devis a échoué. Réessayez dans quelques instants.",
      },
      { status: 502 }
    );
  }

  // Un devis accepté ou refusé garde son statut : seul un devis en attente passe à « envoyé »
  await supabase
    .from("devis")
    .update({ statut: "envoye", envoye_le: new Date().toISOString() })
    .eq("id", id)
    .in("statut", ["brouillon", "envoye"]);

  return Response.json({ message: `Devis ${devis.numero} envoyé à ${destinataire}.` });
}
