import "server-only";
import { classerReponse } from "@/lib/classer-reponse";
import {
  actionPourCategorie,
  LIBELLES_CATEGORIE,
  nettoyerReponse,
  type Classification,
} from "@/lib/classification";
import { aujourdhuiParis } from "@/lib/facture";
import { estReessayable } from "@/lib/ia";
import { notifierUtilisateur } from "@/lib/notifications";
import { creerClientAdmin } from "@/lib/supabase/admin";
import { attendreAvantNouvelleTentative, NOMBRE_TENTATIVES } from "@/lib/taches/reessais";

// Classe la réponse d'un client et applique les actions prévues par le code.
// Ne lève jamais d'erreur : une réponse restée sans catégorie est reprise par la tournée suivante.
export async function traiterReponse(reponseId: string): Promise<string> {
  // Traitement sans utilisateur connecté : client administrateur
  const supabase = creerClientAdmin();

  const { data: reponse } = await supabase
    .from("reponses_clients")
    .select("id, user_id, facture_id, relance_id, expediteur, corps, categorie, factures(numero, statut)")
    .eq("id", reponseId)
    .maybeSingle();

  // Idempotence : une réponse déjà classée ne l'est pas une seconde fois
  if (!reponse || reponse.categorie !== null) {
    return "ignoré";
  }

  const facture = reponse.factures as unknown as { numero: string; statut: string } | null;
  const aujourdhui = aujourdhuiParis();

  // 1. Classification par l'IA, validée contre la liste fixe des catégories.
  // IA indisponible après plusieurs tentatives : la réponse est classée « autre », l'utilisateur décidera.
  let classification: Classification = { categorie: "autre", date_promise: null };

  for (let tentative = 1; tentative <= NOMBRE_TENTATIVES; tentative++) {
    try {
      classification = await classerReponse(nettoyerReponse(reponse.corps), aujourdhui);
      break;
    } catch (erreur) {
      console.error(`Échec de la classification (tentative ${tentative}) :`, erreur);
      if (!estReessayable(erreur) || tentative === NOMBRE_TENTATIVES) break;
      await attendreAvantNouvelleTentative(tentative);
    }
  }

  // 2. Actions automatiques prévues par le code : l'IA n'en déclenche aucune autre.
  // Une facture n'est JAMAIS marquée payée automatiquement.
  const action = actionPourCategorie(classification, aujourdhui);
  const facturePayee = facture?.statut === "payee";

  try {
    if (!facturePayee && (action.pauseJusquau || action.arreter)) {
      const { error } = await supabase
        .from("factures")
        .update(
          action.arreter
            ? { relances_arretees: true }
            : { relances_en_pause_jusqu_au: action.pauseJusquau }
        )
        .eq("id", reponse.facture_id)
        .eq("user_id", reponse.user_id);

      if (error) throw error;

      // Les relances en attente d'envoi sont annulées ; la tournée en recréera après la pause
      const { error: erreurRelances } = await supabase
        .from("relances")
        .update({ statut: "annulee" })
        .eq("facture_id", reponse.facture_id)
        .in("statut", ["brouillon", "validee"]);

      if (erreurRelances) throw erreurRelances;
    }

    const { error: erreurReponse } = await supabase
      .from("reponses_clients")
      .update({
        categorie: classification.categorie,
        date_promise: classification.date_promise,
        action_appliquee: facturePayee ? "Facture déjà payée : aucune action." : action.description,
      })
      .eq("id", reponse.id)
      .is("categorie", null);

    if (erreurReponse) throw erreurReponse;
  } catch (erreur) {
    console.error("Application des actions impossible :", erreur);
    return "erreur";
  }

  // 3. Alerte à l'utilisateur (effet secondaire : un échec ne bloque pas le traitement)
  if (action.alerter) {
    try {
      const appUrl = process.env.APP_URL ?? "";
      await notifierUtilisateur(supabase, reponse.user_id, {
        sujet: `Réponse de votre client : ${LIBELLES_CATEGORIE[classification.categorie].libelle} (facture n° ${facture?.numero ?? "?"})`,
        texte: [
          reponse.relance_id
            ? `${reponse.expediteur} a répondu à votre relance pour la facture n° ${facture?.numero ?? "?"}.`
            : `${reponse.expediteur} vous a écrit. Message rattaché à la facture n° ${facture?.numero ?? "?"}.`,
          `Catégorie proposée par l'IA : ${LIBELLES_CATEGORIE[classification.categorie].libelle}.`,
          action.description,
          "Lisez la réponse et corrigez la catégorie si besoin.",
        ].join("\n\n"),
        liens: [
          { libelle: "Voir les réponses", url: `${appUrl}/reponses` },
          { libelle: "Voir la facture", url: `${appUrl}/factures/${reponse.facture_id}` },
        ],
      });
    } catch (erreur) {
      console.error("Échec de l'alerte :", erreur);
    }
  }

  return classification.categorie;
}
