import "server-only";
import { after } from "next/server";
import { envoyerEmail } from "@/lib/email";
import { nomFichierFacture } from "@/lib/envoi-facture";
import { ajouterJours, aujourdhuiParis, formaterDate, formaterMontant } from "@/lib/facture";
import type { PieceJointe } from "@/lib/messagerie";
import { calculerReglement } from "@/lib/paiements";
import { lireParametres, signatureRelances, type Parametres } from "@/lib/parametres";
import { BUCKET_PIECES_JOINTES } from "@/lib/pieces-jointes";
import { composerRappelEcheance } from "@/lib/rappel-echeance";
import { creerClientAdmin, type ClientAdmin } from "@/lib/supabase/admin";

// Rappel d'échéance : la veille du jour où le client doit payer, il reçoit un e-mail
// avec la facture et le RIB de l'entreprise. Un seul rappel automatique par facture.

type FactureARappeler = {
  id: string;
  user_id: string;
  numero: string;
  objet: string | null;
  montant_ttc: number;
  echeance: string;
  fichier_chemin: string | null;
  rappel_echeance_envoye_le: string | null;
  clients: { nom: string | null; email: string | null } | null;
};

export type ResultatRappels = { envoyes: number; erreurs: number; raison?: string };

type Options = {
  // Limite aux factures d'un utilisateur (déclenchement à l'ouverture de l'application)
  userId?: string;
  // Rappel demandé à la main pour une facture : part quelle que soit la date, même s'il y en a déjà eu un
  factureId?: string;
};

async function telecharger(supabase: ClientAdmin, bucket: string, chemin: string): Promise<Buffer> {
  const { data, error } = await supabase.storage.from(bucket).download(chemin);
  if (error || !data) throw new Error(`Fichier illisible (${chemin}) : ${error?.message}`);
  return Buffer.from(await data.arrayBuffer());
}

function extension(type: string | null): string {
  if (type === "image/jpeg") return "jpg";
  if (type === "image/png") return "png";
  return "pdf";
}

export async function envoyerRappelsEcheance(
  supabase: ClientAdmin,
  aujourdhui: string,
  options: Options = {}
): Promise<ResultatRappels> {
  const manuel = Boolean(options.factureId);
  const demain = ajouterJours(aujourdhui, 1);

  let requete = supabase
    .from("factures")
    .select(
      "id, user_id, numero, objet, montant_ttc, echeance, fichier_chemin, rappel_echeance_envoye_le, clients(nom, email)"
    )
    .eq("statut", "en_attente")
    .eq("brouillon", false);

  if (options.factureId) {
    requete = requete.eq("id", options.factureId);
  } else {
    requete = requete.is("rappel_echeance_envoye_le", null).in("echeance", [aujourdhui, demain]);
  }
  if (options.userId) requete = requete.eq("user_id", options.userId);

  const { data, error } = await requete;
  if (error) throw error;

  const factures = (data ?? []) as unknown as FactureARappeler[];
  if (factures.length === 0) {
    return { envoyes: 0, erreurs: 0, raison: manuel ? "Cette facture est déjà réglée ou n'est pas validée." : undefined };
  }

  const parametresParUtilisateur = new Map<string, Parametres>();
  let envoyes = 0;
  let erreurs = 0;
  let raison: string | undefined;

  for (const facture of factures) {
    let parametres = parametresParUtilisateur.get(facture.user_id);
    if (!parametres) {
      parametres = await lireParametres(supabase, facture.user_id);
      parametresParUtilisateur.set(facture.user_id, parametres);
    }

    // Le rappel automatique ne part que si l'utilisateur l'a activé
    if (!manuel && !parametres.rappel_veille) continue;

    const destinataire = facture.clients?.email;
    if (!destinataire) {
      raison = "Ce client n'a pas d'adresse e-mail.";
      continue;
    }

    const { data: paiements } = await supabase.from("paiements").select("montant").eq("facture_id", facture.id);
    const reglement = calculerReglement(facture.montant_ttc, paiements ?? []);
    if (reglement.reste <= 0) {
      raison = "Cette facture est déjà réglée.";
      continue;
    }

    // Réservation : si deux traitements tournent en même temps, un seul envoie le rappel
    const precedent = facture.rappel_echeance_envoye_le;
    let reservation = supabase
      .from("factures")
      .update({ rappel_echeance_envoye_le: new Date().toISOString() })
      .eq("id", facture.id);
    if (!manuel) reservation = reservation.is("rappel_echeance_envoye_le", null);

    const { data: reservee } = await reservation.select("id").maybeSingle();
    if (!reservee) continue;

    try {
      const piecesJointes: PieceJointe[] = [];

      if (facture.fichier_chemin) {
        piecesJointes.push({
          nom: nomFichierFacture(facture.numero),
          type: "application/pdf",
          contenu: await telecharger(supabase, "factures", facture.fichier_chemin),
        });
      }

      if (parametres.rib_chemin) {
        const nomEntreprise = parametres.nom_affiche.trim().replace(/[^\w.-]+/g, "_");
        piecesJointes.push({
          nom: `RIB${nomEntreprise ? `-${nomEntreprise}` : ""}.${extension(parametres.rib_type)}`,
          type: parametres.rib_type ?? "application/pdf",
          contenu: await telecharger(supabase, BUCKET_PIECES_JOINTES, parametres.rib_chemin),
        });
      }

      const email = composerRappelEcheance({
        client: facture.clients?.nom ?? null,
        entreprise: parametres.nom_affiche,
        numero: facture.numero,
        objet: facture.objet,
        montant: formaterMontant(Number(facture.montant_ttc)),
        echeance: formaterDate(facture.echeance),
        quand: facture.echeance === demain ? "demain" : facture.echeance === aujourdhui ? "aujourdhui" : "autre",
        reglement:
          reglement.regle > 0
            ? { dejaRegle: formaterMontant(reglement.regle), resteAPayer: formaterMontant(reglement.reste) }
            : null,
        avecFacture: Boolean(facture.fichier_chemin),
        avecRib: Boolean(parametres.rib_chemin),
        signature: signatureRelances(parametres),
      });

      await envoyerEmail({
        destinataire,
        sujet: email.sujet,
        html: email.html,
        piecesJointes,
        entreprise: { nom: parametres.nom_affiche, coordonnees: parametres.coordonnees },
      });

      envoyes++;
    } catch (erreur) {
      console.error(`Rappel d'échéance de la facture ${facture.numero} impossible :`, erreur);
      erreurs++;
      // L'e-mail n'est pas parti : la facture retrouve son état, le rappel sera retenté
      await supabase.from("factures").update({ rappel_echeance_envoye_le: precedent }).eq("id", facture.id);
    }
  }

  return { envoyes, erreurs, raison };
}

// L'application tourne sur l'ordinateur de l'utilisateur, sans tâche planifiée : les rappels
// du jour partent quand il l'ouvre, après l'affichage de la page. Sans effet si rien n'est dû.
export function declencherRappelsEcheance(userId: string) {
  after(async () => {
    try {
      await envoyerRappelsEcheance(creerClientAdmin(), aujourdhuiParis(), { userId });
    } catch (erreur) {
      console.error("Envoi des rappels d'échéance impossible :", erreur);
    }
  });
}
