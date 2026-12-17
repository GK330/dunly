import { estTesteur, MESSAGE_ENVOI_TESTEUR } from "@/lib/acces";
import { envoyerEmail } from "@/lib/email";
import { nomFichierFacture } from "@/lib/envoi-facture";
import {
  composerMessageLibre,
  lireMessageLibre,
  NOMBRE_MAX_FICHIERS,
  nomFichierSur,
  TAILLE_MAX_FICHIERS,
} from "@/lib/message-libre";
import { ErreurMessagerie, type PieceJointe } from "@/lib/messagerie";
import { lireParametres } from "@/lib/parametres";
import { BUCKET_PIECES_JOINTES, TAILLE_MAX_TOTALE } from "@/lib/pieces-jointes";
import { genererPdfRecu } from "@/lib/recu-pdf";
import { chargerPaiement, donneesDuRecu } from "@/lib/recu-serveur";
import { reponseErreurBase, reponseIntrouvable, reponseNonConnecte } from "@/lib/reponses-api";
import { creerClientServeur } from "@/lib/supabase/server";
import { ErreurValidation, estUuid } from "@/lib/validation";

export const maxDuration = 60;

function identifiants(formulaire: FormData, champ: string): string[] {
  const valeurs = formulaire.getAll(champ);

  if (valeurs.length > 20 || !valeurs.every(estUuid)) {
    throw new ErreurValidation("Requête invalide.");
  }

  return [...new Set(valeurs as string[])];
}

// Message libre à un client : objet et texte écrits par l'utilisateur, avec les factures,
// les reçus et les fichiers qu'il a choisi de joindre
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return reponseNonConnecte("envoyer un message");
  if (estTesteur(user.email)) {
    return Response.json({ erreur: MESSAGE_ENVOI_TESTEUR }, { status: 403 });
  }
  if (!estUuid(id)) return reponseIntrouvable("Client");

  let destinataire: string;
  let message: { sujet: string; texte: string };
  const piecesJointes: PieceJointe[] = [];

  try {
    // Avec la session de l'utilisateur : la Row Level Security garantit que le client est le sien
    const { data: client } = await supabase
      .from("clients")
      .select("id, nom, email")
      .eq("id", id)
      .maybeSingle<{ id: string; nom: string; email: string | null }>();

    if (!client) return reponseIntrouvable("Client");
    if (!client.email) {
      throw new ErreurValidation("Ce client n'a pas d'adresse e-mail : ajoutez-la sur sa fiche.");
    }
    destinataire = client.email;

    let formulaire: FormData;
    try {
      formulaire = await request.formData();
    } catch {
      throw new ErreurValidation("Requête invalide ou fichiers trop lourds.");
    }

    message = lireMessageLibre(formulaire.get("sujet"), formulaire.get("texte"));

    // 1. Factures du client qui ont un PDF
    const idsFactures = identifiants(formulaire, "factures");
    if (idsFactures.length > 0) {
      const { data: factures, error } = await supabase
        .from("factures")
        .select("id, numero, fichier_chemin")
        .eq("client_id", id)
        .in("id", idsFactures);

      if (error) throw error;
      if ((factures ?? []).length !== idsFactures.length) {
        throw new ErreurValidation("Une facture à joindre est introuvable.");
      }

      for (const facture of factures ?? []) {
        if (!facture.fichier_chemin || !facture.numero) {
          throw new ErreurValidation("Une facture à joindre n'a pas de PDF.");
        }

        const { data: fichier, error: erreurFichier } = await supabase.storage
          .from("factures")
          .download(facture.fichier_chemin);

        if (erreurFichier || !fichier) {
          throw new Error(`PDF de la facture illisible : ${erreurFichier?.message}`);
        }

        piecesJointes.push({
          nom: nomFichierFacture(facture.numero),
          type: "application/pdf",
          contenu: Buffer.from(await fichier.arrayBuffer()),
        });
      }
    }

    // 2. Reçus déjà numérotés des paiements de ce client
    for (const paiementId of identifiants(formulaire, "recus")) {
      const charge = await chargerPaiement(supabase, paiementId);

      if (!charge || charge.facture.client_id !== id || !charge.paiement.recu_numero) {
        throw new ErreurValidation("Un reçu à joindre est introuvable.");
      }

      const numero = charge.paiement.recu_numero;
      const pdf = await genererPdfRecu(await donneesDuRecu(supabase, charge, numero));

      piecesJointes.push({
        nom: `recu-${numero}.pdf`,
        type: "application/pdf",
        contenu: Buffer.from(pdf),
      });
    }

    // 3. RIB de l'entreprise, déposé dans les paramètres
    if (formulaire.get("rib") === "oui") {
      const { rib_chemin, rib_type, nom_affiche } = await lireParametres(supabase, user.id);
      if (!rib_chemin) {
        throw new ErreurValidation("Aucun RIB enregistré : déposez-le dans les paramètres.");
      }

      const { data: rib, error: erreurRib } = await supabase.storage
        .from(BUCKET_PIECES_JOINTES)
        .download(rib_chemin);
      if (erreurRib || !rib) throw new Error(`RIB illisible : ${erreurRib?.message}`);

      const extension = rib_type === "image/jpeg" ? "jpg" : rib_type === "image/png" ? "png" : "pdf";
      const entreprise = nom_affiche.trim().replace(/[^\w.-]+/g, "_");

      piecesJointes.push({
        nom: `RIB${entreprise ? `-${entreprise}` : ""}.${extension}`,
        type: rib_type ?? "application/pdf",
        contenu: Buffer.from(await rib.arrayBuffer()),
      });
    }

    // 4. Fichiers ajoutés depuis l'ordinateur
    const fichiers = formulaire.getAll("fichiers").filter((valeur) => valeur instanceof File);
    if (fichiers.length > NOMBRE_MAX_FICHIERS) {
      throw new ErreurValidation(`${NOMBRE_MAX_FICHIERS} fichiers au maximum.`);
    }
    if (fichiers.reduce((somme, fichier) => somme + fichier.size, 0) > TAILLE_MAX_FICHIERS) {
      throw new ErreurValidation("Les fichiers ajoutés dépassent 8 Mo au total.");
    }

    for (const fichier of fichiers) {
      if (fichier.size === 0) continue;

      piecesJointes.push({
        nom: nomFichierSur(fichier.name),
        type: fichier.type || "application/octet-stream",
        contenu: Buffer.from(await fichier.arrayBuffer()),
      });
    }

    if (piecesJointes.reduce((somme, piece) => somme + piece.contenu.length, 0) > TAILLE_MAX_TOTALE) {
      throw new ErreurValidation("Les pièces jointes dépassent la taille acceptée par Gmail.");
    }
  } catch (erreur) {
    return reponseErreurBase(erreur, "Erreur lors de la préparation du message");
  }

  try {
    const parametres = await lireParametres(supabase, user.id);

    await envoyerEmail({
      compte: user.id,
      destinataire,
      sujet: message.sujet,
      html: composerMessageLibre(message.texte),
      piecesJointes,
      entreprise: { nom: parametres.nom_affiche, coordonnees: parametres.coordonnees },
    });
  } catch (erreur) {
    console.error("Envoi du message impossible :", erreur);
    return Response.json(
      {
        erreur:
          erreur instanceof ErreurMessagerie
            ? erreur.message
            : "L'envoi du message a échoué. Réessayez dans quelques instants.",
      },
      { status: 502 }
    );
  }

  return Response.json({ message: `Message envoyé à ${destinataire}.` });
}
