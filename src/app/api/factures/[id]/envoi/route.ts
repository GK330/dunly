import { estTesteur, MESSAGE_ENVOI_TESTEUR } from "@/lib/acces";
import { echeancesAffichees } from "@/lib/echeancier";
import { envoyerEmail } from "@/lib/email";
import { composerEmailFacture, nomFichierFacture } from "@/lib/envoi-facture";
import { formaterDate, formaterMontant } from "@/lib/facture";
import { ErreurMessagerie, type PieceJointe } from "@/lib/messagerie";
import { calculerReglement } from "@/lib/paiements";
import { lireParametres, signatureRelances } from "@/lib/parametres";
import { reponseErreurBase, reponseIntrouvable, reponseNonConnecte } from "@/lib/reponses-api";
import { creerClientServeur } from "@/lib/supabase/server";
import { ErreurValidation, estUuid } from "@/lib/validation";

export const maxDuration = 60;

type FactureAEnvoyer = {
  id: string;
  user_id: string;
  numero: string | null;
  montant_ttc: number | null;
  emise_le: string | null;
  echeance: string | null;
  echeancier: unknown;
  brouillon: boolean;
  fichier_chemin: string | null;
  objet: string | null;
  clients: { nom: string | null; email: string | null } | null;
};

// Envoi de la facture au client, avec son PDF en pièce jointe quand elle en a un
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return reponseNonConnecte("envoyer une facture");
  if (estTesteur(user.email)) {
    return Response.json({ erreur: MESSAGE_ENVOI_TESTEUR }, { status: 403 });
  }
  if (!estUuid(id)) return reponseIntrouvable("Facture");

  let facture: FactureAEnvoyer;
  let destinataire: string;
  const piecesJointes: PieceJointe[] = [];

  try {
    // Avec la session de l'utilisateur : la Row Level Security garantit que la facture est la sienne
    const { data } = await supabase
      .from("factures")
      .select(
        "id, user_id, numero, montant_ttc, emise_le, echeance, echeancier, brouillon, fichier_chemin, objet, clients(nom, email)"
      )
      .eq("id", id)
      .maybeSingle();

    if (!data) return reponseIntrouvable("Facture");
    facture = data as unknown as FactureAEnvoyer;

    if (facture.brouillon || !facture.numero) {
      throw new ErreurValidation("Validez la facture avant de l'envoyer.");
    }
    if (!facture.clients?.email) {
      throw new ErreurValidation("Ce client n'a pas d'adresse e-mail : ajoutez-la sur sa fiche.");
    }
    destinataire = facture.clients.email;

    if (facture.fichier_chemin) {
      const { data: fichier, error } = await supabase.storage
        .from("factures")
        .download(facture.fichier_chemin);

      if (error || !fichier) throw new Error(`PDF de la facture illisible : ${error?.message}`);

      piecesJointes.push({
        nom: nomFichierFacture(facture.numero),
        type: "application/pdf",
        contenu: Buffer.from(await fichier.arrayBuffer()),
      });
    }
  } catch (erreur) {
    return reponseErreurBase(erreur, "Erreur lors de la préparation de l'envoi");
  }

  try {
    const [parametres, { data: paiements }] = await Promise.all([
      lireParametres(supabase, facture.user_id),
      supabase.from("paiements").select("montant").eq("facture_id", id),
    ]);
    const reglement = calculerReglement(facture.montant_ttc, paiements ?? []);

    const email = composerEmailFacture({
      numero: facture.numero!,
      montant: formaterMontant(facture.montant_ttc),
      dateFacture: formaterDate(facture.emise_le),
      echeance: formaterDate(facture.echeance),
      echeances: echeancesAffichees(facture.echeancier),
      reglement:
        reglement.regle > 0
          ? {
              dejaRegle: formaterMontant(reglement.regle),
              resteAPayer: formaterMontant(reglement.reste),
            }
          : null,
      avecPdf: piecesJointes.length > 0,
      signature: signatureRelances(parametres),
      client: facture.clients.nom,
      entreprise: parametres.nom_affiche,
      objet: facture.objet,
    });

    await envoyerEmail({
      compte: user.id,
      destinataire,
      sujet: email.sujet,
      html: email.html,
      piecesJointes,
      entreprise: { nom: parametres.nom_affiche, coordonnees: parametres.coordonnees },
    });
  } catch (erreur) {
    console.error("Envoi de la facture impossible :", erreur);
    return Response.json(
      {
        erreur:
          erreur instanceof ErreurMessagerie
            ? erreur.message
            : "L'envoi de la facture a échoué. Réessayez dans quelques instants.",
      },
      { status: 502 }
    );
  }

  await supabase.from("factures").update({ envoyee_le: new Date().toISOString() }).eq("id", id);

  return Response.json({ message: `Facture ${facture.numero} envoyée à ${destinataire}.` });
}
