import "server-only";
import { lireEcheancierStocke, montantExigible } from "@/lib/echeancier";
import { ajouterJours, aujourdhuiParis, statutAffiche } from "@/lib/facture";
import type { ClientAdmin } from "@/lib/supabase/admin";
import { calculerIndicateurs } from "@/lib/tableau-de-bord";
import { envoyerRelance } from "@/lib/taches/envoyer-relance";
import {
  composerClavier,
  composerMessage,
  composerResume,
  empreinteResume,
  envoyerTelegram,
  jetonTelegram,
  lireLiaison,
  resumeANouveau,
  type DonneesResume,
  type LiaisonTelegram,
} from "@/lib/telegram";

// Traitements Telegram qui touchent à la base : liaison d'un compte, résumé du matin,
// validation d'une relance depuis la conversation.

export async function lireLiaisonDuCompte(
  supabase: ClientAdmin,
  userId: string
): Promise<LiaisonTelegram | null> {
  const { data } = await supabase.auth.admin.getUserById(userId);

  return lireLiaison(data.user?.app_metadata);
}

// Supabase fusionne les métadonnées : seule la clé « telegram » est touchée (null l'efface)
export async function enregistrerLiaison(
  supabase: ClientAdmin,
  userId: string,
  liaison: LiaisonTelegram | null
): Promise<void> {
  const { error } = await supabase.auth.admin.updateUserById(userId, {
    app_metadata: { telegram: liaison },
  });

  if (error) throw error;
}

async function chargerDonneesResume(
  supabase: ClientAdmin,
  userId: string,
  aujourdhui: string
): Promise<DonneesResume> {
  const [factures, paiements, relances] = await Promise.all([
    supabase
      .from("factures")
      .select("id, montant_ttc, statut, brouillon, echeance, echeancier")
      .eq("user_id", userId),
    supabase.from("paiements").select("facture_id, montant, paye_le").eq("user_id", userId),
    supabase
      .from("relances")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("statut", "brouillon")
      .not("contenu", "is", null),
  ]);

  if (factures.error) throw factures.error;
  if (paiements.error) throw paiements.error;

  const indicateurs = calculerIndicateurs(factures.data, paiements.data, [], 0, aujourdhui);

  const regle = new Map<string, number>();
  for (const paiement of paiements.data) {
    regle.set(paiement.facture_id, (regle.get(paiement.facture_id) ?? 0) + Number(paiement.montant));
  }

  const limite = ajouterJours(aujourdhui, 7);
  let nombreEcheancesAujourdhui = 0;
  let echeancesAujourdhui = 0;
  let nombreEcheancesSemaine = 0;
  let echeancesSemaine = 0;

  for (const facture of factures.data) {
    if (statutAffiche(facture, aujourdhui) !== "en_attente") continue;
    if (!facture.echeance || facture.echeance > limite) continue;

    const dejaRegle = regle.get(facture.id) ?? 0;
    // Paiement en plusieurs fois : seul le montant de l'échéance en cours est attendu cette semaine
    const tranches = lireEcheancierStocke(facture.echeancier);
    const attendu = tranches
      ? montantExigible(tranches, dejaRegle, facture.echeance)
      : Number(facture.montant_ttc ?? 0) - dejaRegle;
    if (attendu <= 0) continue;

    // Une échéance du jour est signalée à part : « dans les 7 jours » serait trompeur
    if (facture.echeance === aujourdhui) {
      nombreEcheancesAujourdhui++;
      echeancesAujourdhui += attendu;
    } else {
      nombreEcheancesSemaine++;
      echeancesSemaine += attendu;
    }
  }

  return {
    nombreEnRetard: indicateurs.nombreEnRetard,
    enRetard: indicateurs.enRetard,
    nombreAValider: relances.count ?? 0,
    nombreEcheancesAujourdhui,
    echeancesAujourdhui,
    nombreEcheancesSemaine,
    echeancesSemaine,
    encaisseCeMois: indicateurs.encaisseCeMois,
  };
}

// Envoie le résumé à une conversation. Rend faux s'il n'y avait rien à signaler.
export async function envoyerResume(
  supabase: ClientAdmin,
  userId: string,
  chatId: string,
  aujourdhui = aujourdhuiParis()
): Promise<boolean> {
  const resume = composerResume(await chargerDonneesResume(supabase, userId, aujourdhui));
  if (!resume) return false;

  await expedierResume(chatId, resume);
  return true;
}

async function expedierResume(chatId: string, resume: string): Promise<void> {
  const appUrl = process.env.APP_URL ?? "";

  await envoyerTelegram(
    chatId,
    composerMessage("Votre point du matin", resume),
    composerClavier([
      { libelle: "Ouvrir le tableau de bord", url: `${appUrl}/tableau-de-bord` },
      { libelle: "Voir les relances", url: `${appUrl}/relances` },
    ])
  );
}

// Tournée quotidienne : un résumé par compte relié, une seule fois par jour,
// et seulement s'il a changé depuis le dernier envoyé (la commande /resume le donne à tout moment)
export async function envoyerResumesDuMatin(supabase: ClientAdmin, aujourdhui: string) {
  if (!jetonTelegram()) return { resumesEnvoyes: 0 };

  let resumesEnvoyes = 0;

  for (let page = 1; ; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;

    for (const compte of data.users) {
      const liaison = lireLiaison(compte.app_metadata);
      if (!liaison || liaison.resume_le === aujourdhui) continue;

      try {
        const resume = composerResume(await chargerDonneesResume(supabase, compte.id, aujourdhui));
        let empreinte = liaison.resume_empreinte;

        if (resumeANouveau(resume, liaison)) {
          await expedierResume(liaison.chat_id, resume!);
          empreinte = empreinteResume(resume!);
          resumesEnvoyes++;
        } else if (resume === null) {
          // Rien à signaler : le prochain point qui aura du contenu partira
          empreinte = undefined;
        }

        await enregistrerLiaison(supabase, compte.id, {
          chat_id: liaison.chat_id,
          resume_le: aujourdhui,
          ...(empreinte ? { resume_empreinte: empreinte } : {}),
        });
      } catch (erreur) {
        // Un compte en échec (bot bloqué, par exemple) ne prive pas les autres de leur résumé
        console.error("Résumé Telegram impossible :", erreur);
      }
    }

    if (data.users.length < 200) break;
  }

  return { resumesEnvoyes };
}

// Bouton « Valider » d'une notification de relance. Rend la phrase à afficher dans Telegram.
export async function validerDepuisTelegram(
  supabase: ClientAdmin,
  relanceId: string,
  chatId: string
): Promise<{ faite: boolean; message: string }> {
  const { data: relance } = await supabase
    .from("relances")
    .select("id, user_id, statut, prevue_le")
    .eq("id", relanceId)
    .maybeSingle();

  // La conversation doit être celle du propriétaire de la relance
  const liaison = relance ? await lireLiaisonDuCompte(supabase, relance.user_id) : null;
  if (!relance || liaison?.chat_id !== chatId) {
    return { faite: false, message: "Relance introuvable." };
  }

  if (relance.statut !== "brouillon") {
    return { faite: true, message: "Cette relance a déjà été traitée." };
  }

  const { data: validee, error } = await supabase
    .from("relances")
    .update({ statut: "validee" })
    .eq("id", relanceId)
    .eq("statut", "brouillon")
    .not("contenu", "is", null)
    .select("id")
    .maybeSingle();

  if (error || !validee) {
    return { faite: false, message: "Cette relance ne peut pas être validée pour le moment." };
  }

  // Date d'envoi déjà atteinte : elle part tout de suite, sans attendre la tournée du lendemain
  if (relance.prevue_le <= aujourdhuiParis()) {
    const resultat = await envoyerRelance(relanceId);

    if (resultat === "envoyée") return { faite: true, message: "Relance validée et envoyée ✅" };
    if (resultat === "annulée") {
      return { faite: true, message: "La facture est déjà réglée : relance annulée." };
    }

    return { faite: true, message: "Relance validée. L’envoi n’a pas abouti : ouvrez l’application." };
  }

  return { faite: true, message: "Relance validée ✅ Elle partira à la date prévue." };
}
