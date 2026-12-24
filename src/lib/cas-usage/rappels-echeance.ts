import { echeanceEnCours, lireEcheancierStocke, montantExigible } from "@/lib/echeancier";
import type { Email } from "@/lib/email";
import { nomFichierFacture } from "@/lib/envoi-facture";
import { ajouterJours, formaterDate, formaterMontant } from "@/lib/facture";
import type { PieceJointe } from "@/lib/messagerie";
import { calculerReglement } from "@/lib/paiements";
import { signatureRelances, type Parametres } from "@/lib/parametres";
import { BUCKET_PIECES_JOINTES } from "@/lib/pieces-jointes";
import { composerRappelEcheance } from "@/lib/rappel-echeance";

// Rappel d'échéance : la veille du jour où le client doit payer, il reçoit un e-mail
// avec la facture et le RIB de l'entreprise. Un seul rappel automatique par facture.

export type FactureARappeler = {
  id: string;
  user_id: string;
  numero: string;
  objet: string | null;
  montant_ttc: number;
  echeance: string;
  // Paiement en plusieurs fois : la date « echeance » est celle de l'échéance en cours
  echeancier?: unknown;
  fichier_chemin: string | null;
  rappel_echeance_envoye_le: string | null;
  clients: { nom: string | null; email: string | null } | null;
};

export type ResultatRappels = { envoyes: number; erreurs: number; raison?: string };

export type FiltreRappels = {
  // Limite aux factures d'un utilisateur (déclenchement à l'ouverture de l'application)
  userId?: string;
  // Rappel demandé à la main pour une facture : part quelle que soit la date, même s'il y en a déjà eu un
  factureId?: string;
};

export interface DepotRappels {
  // Factures validées et non payées. Sans factureId : seulement celles jamais rappelées dont l'échéance est dans la liste.
  facturesARappeler(filtre: FiltreRappels, echeances: string[]): Promise<FactureARappeler[]>;
  parametres(userId: string): Promise<Parametres>;
  montantsRegles(factureId: string): Promise<{ montant: number }[]>;
  // Réservation : si deux traitements tournent en même temps, un seul obtient « vrai »
  reserver(factureId: string, reservation: { maintenant: string; seulementSiJamaisEnvoye: boolean }): Promise<boolean>;
  restaurer(factureId: string, precedent: string | null): Promise<void>;
  telecharger(bucket: string, chemin: string): Promise<Buffer>;
}

export type DependancesRappels = {
  depot: DepotRappels;
  envoyerEmail: (email: Email) => Promise<void>;
  aujourdhui: string;
  maintenant: () => string;
};

function extensionRib(type: string | null): string {
  if (type === "image/jpeg") return "jpg";
  if (type === "image/png") return "png";
  return "pdf";
}

async function rassemblerPiecesJointes(
  facture: FactureARappeler,
  parametres: Parametres,
  depot: DepotRappels
): Promise<PieceJointe[]> {
  const pieces: PieceJointe[] = [];

  if (facture.fichier_chemin) {
    pieces.push({
      nom: nomFichierFacture(facture.numero),
      type: "application/pdf",
      contenu: await depot.telecharger("factures", facture.fichier_chemin),
    });
  }

  if (parametres.rib_chemin) {
    const nomEntreprise = parametres.nom_affiche.trim().replace(/[^\w.-]+/g, "_");
    pieces.push({
      nom: `RIB${nomEntreprise ? `-${nomEntreprise}` : ""}.${extensionRib(parametres.rib_type)}`,
      type: parametres.rib_type ?? "application/pdf",
      contenu: await depot.telecharger(BUCKET_PIECES_JOINTES, parametres.rib_chemin),
    });
  }

  return pieces;
}

export async function envoyerRappels(
  filtre: FiltreRappels,
  { depot, envoyerEmail, aujourdhui, maintenant }: DependancesRappels
): Promise<ResultatRappels> {
  const manuel = Boolean(filtre.factureId);
  const demain = ajouterJours(aujourdhui, 1);

  const factures = await depot.facturesARappeler(filtre, [aujourdhui, demain]);
  if (factures.length === 0) {
    return {
      envoyes: 0,
      erreurs: 0,
      raison: manuel ? "Cette facture est déjà réglée ou n'est pas validée." : undefined,
    };
  }

  const parametresParUtilisateur = new Map<string, Parametres>();
  let envoyes = 0;
  let erreurs = 0;
  let raison: string | undefined;

  for (const facture of factures) {
    let parametres = parametresParUtilisateur.get(facture.user_id);
    if (!parametres) {
      parametres = await depot.parametres(facture.user_id);
      parametresParUtilisateur.set(facture.user_id, parametres);
    }

    // Le rappel automatique ne part que si l'utilisateur l'a activé
    if (!manuel && !parametres.rappel_veille) continue;

    const destinataire = facture.clients?.email;
    if (!destinataire) {
      raison = "Ce client n'a pas d'adresse e-mail.";
      continue;
    }

    const reglement = calculerReglement(facture.montant_ttc, await depot.montantsRegles(facture.id));
    if (reglement.reste <= 0) {
      raison = "Cette facture est déjà réglée.";
      continue;
    }

    // Paiement en plusieurs fois : le rappel porte sur l'échéance en cours et son montant
    const tranches = lireEcheancierStocke(facture.echeancier);
    const enCours = tranches ? echeanceEnCours(tranches, reglement.regle) : null;
    const tranche =
      tranches && enCours
        ? {
            rang: enCours.rang,
            nombre: tranches.length,
            aRegler: formaterMontant(montantExigible(tranches, reglement.regle, facture.echeance)),
          }
        : null;

    const precedent = facture.rappel_echeance_envoye_le;
    const reservee = await depot.reserver(facture.id, {
      maintenant: maintenant(),
      seulementSiJamaisEnvoye: !manuel,
    });
    if (!reservee) continue;

    try {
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
        tranche,
        avecFacture: Boolean(facture.fichier_chemin),
        avecRib: Boolean(parametres.rib_chemin),
        signature: signatureRelances(parametres),
      });

      await envoyerEmail({
        compte: facture.user_id,
        destinataire,
        sujet: email.sujet,
        html: email.html,
        piecesJointes: await rassemblerPiecesJointes(facture, parametres, depot),
        entreprise: { nom: parametres.nom_affiche, coordonnees: parametres.coordonnees },
      });

      envoyes++;
    } catch (erreur) {
      console.error(`Rappel d'échéance de la facture ${facture.numero} impossible :`, erreur);
      erreurs++;
      // L'e-mail n'est pas parti : la facture retrouve son état, le rappel sera retenté
      await depot.restaurer(facture.id, precedent);
    }
  }

  return { envoyes, erreurs, raison };
}
