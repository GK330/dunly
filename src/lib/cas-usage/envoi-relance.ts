import {
  composerRelance,
  estRelancable,
  type ContexteRelance,
  type FactureRelancee,
  type Relance,
} from "@/lib/contexte-relance";
import type { Email } from "@/lib/email";
import type { PieceJointe } from "@/lib/messagerie";
import type { StatutRelance } from "@/lib/relances";

export type ResultatEnvoi = "envoyée" | "annulée" | "ignoré" | "erreur";

const TENTATIVES_ENVOI = 2;

export interface DepotEnvoiRelance {
  chargerContexte(relanceId: string): Promise<ContexteRelance | null>;
  annuler(relanceId: string, statutsAutorises: StatutRelance[]): Promise<void>;
  // Réservation : un seul traitement peut faire passer la relance à « envoyée »
  reserver(relanceId: string, statutsAutorises: StatutRelance[], maintenant: string): Promise<boolean>;
  liberer(relanceId: string, statut: StatutRelance): Promise<void>;
  // Lève une erreur si un document est illisible : la relance ne part pas sans ses pièces
  piecesJointes(relance: Relance, facture: FactureRelancee): Promise<PieceJointe[]>;
}

export type DependancesEnvoiRelance = {
  depot: DepotEnvoiRelance;
  envoyerEmail: (email: Email) => Promise<void>;
  adresseReponse: (relanceId: string) => string;
  attendre: (tentative: number) => Promise<void>;
  aujourdhui: string;
  maintenant: () => string;
};

// Envoie une relance au client. Ne lève jamais d'erreur liée à l'envoi :
// en cas d'échec, la relance retrouve son statut et la tournée suivante la reprendra.
export async function envoyerRelancePrete(
  relanceId: string,
  { depot, envoyerEmail, adresseReponse, attendre, aujourdhui, maintenant }: DependancesEnvoiRelance
): Promise<ResultatEnvoi> {
  const contexte = await depot.chargerContexte(relanceId);
  if (!contexte) return "ignoré";

  const { relance, facture, parametres } = contexte;

  // Avec la validation activée, seule une relance validée par l'utilisateur peut partir
  const autorises: StatutRelance[] = parametres.validation_relances
    ? ["validee"]
    : ["validee", "brouillon"];

  if (
    !autorises.includes(relance.statut) ||
    relance.envoyee_le !== null ||
    !relance.contenu ||
    relance.prevue_le > aujourdhui
  ) {
    return "ignoré";
  }

  // Dernière vérification juste avant l'envoi : payée, en pause ou arrêtée entre-temps ?
  const destinataire = facture.clients?.email;

  // Client joignable par WhatsApp seulement : la relance attend que l'utilisateur l'envoie lui-même
  if (!destinataire && facture.clients?.telephone && estRelancable(facture, aujourdhui)) {
    return "ignoré";
  }
  if (!estRelancable(facture, aujourdhui) || !destinataire) {
    await depot.annuler(relance.id, autorises);
    return "annulée";
  }

  // Si deux envois sont lancés en même temps, le second ne trouve plus rien à envoyer
  const reservee = await depot.reserver(relance.id, autorises, maintenant());
  if (!reservee) return "ignoré";

  const email = composerRelance(contexte);

  for (let tentative = 1; tentative <= TENTATIVES_ENVOI; tentative++) {
    try {
      await envoyerEmail({
        compte: relance.user_id,
        destinataire,
        sujet: email.sujet,
        html: email.html,
        piecesJointes: await depot.piecesJointes(relance, facture),
        // Adresse de réponse propre à cette relance : la réponse du client sera rattachée à sa facture
        repondreA: adresseReponse(relance.id),
        entreprise: { nom: parametres.nom_affiche, coordonnees: parametres.coordonnees },
      });

      return "envoyée";
    } catch (erreur) {
      console.error(`Échec de l'envoi de la relance (tentative ${tentative}) :`, erreur);
      if (tentative < TENTATIVES_ENVOI) await attendre(tentative);
    }
  }

  // L'e-mail n'est pas parti : la relance retrouve son statut, la prochaine tournée la reprendra
  await depot.liberer(relance.id, relance.statut);

  return "erreur";
}
