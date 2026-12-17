import "server-only";
import { envoyerEmail } from "@/lib/email";
import { echapperHtml, paragraphesHtml } from "@/lib/html";
import type { ClientAdmin } from "@/lib/supabase/admin";
import {
  composerClavier,
  composerMessage,
  envoyerTelegram,
  jetonTelegram,
  lireLiaison,
  type Action,
  type Lien,
} from "@/lib/telegram";

// Messages envoyés à l'indépendant lui-même : sur Telegram s'il l'a relié, et par e-mail.
// Le garde-fou de envoyerEmail s'applique aussi.

export async function adresseUtilisateur(supabase: ClientAdmin, userId: string): Promise<string> {
  const { data, error } = await supabase.auth.admin.getUserById(userId);
  const adresse = data.user?.email;

  if (error || !adresse) {
    throw new Error("Adresse e-mail de l'utilisateur introuvable.");
  }

  return adresse;
}

export async function notifierUtilisateur(
  supabase: ClientAdmin,
  userId: string,
  // actions : boutons qui agissent directement depuis Telegram
  message: { sujet: string; texte: string; liens: Lien[]; actions?: Action[] }
) {
  const { data, error } = await supabase.auth.admin.getUserById(userId);
  const destinataire = data.user?.email;

  if (error || !destinataire) {
    throw new Error("Adresse e-mail de l'utilisateur introuvable.");
  }

  // Telegram d'abord : un échec est journalisé et n'empêche pas l'e-mail
  let recuSurTelegram = false;
  const liaison = jetonTelegram() ? lireLiaison(data.user?.app_metadata) : null;

  if (liaison) {
    try {
      await envoyerTelegram(
        liaison.chat_id,
        composerMessage(message.sujet, message.texte),
        composerClavier(message.liens, message.actions)
      );
      recuSurTelegram = true;
    } catch (erreur) {
      console.error("Notification Telegram impossible :", erreur);
    }
  }

  const boutons = message.liens
    .map(
      (lien) =>
        `<a href="${echapperHtml(lien.url)}" style="display:inline-block;margin:0 8px 8px 0;padding:10px 16px;background:#2563eb;color:#fff;text-decoration:none;border-radius:4px">${echapperHtml(lien.libelle)}</a>`
    )
    .join("");

  try {
    await envoyerEmail({
      compte: userId,
      destinataire,
      sujet: message.sujet,
      html: `${paragraphesHtml(message.texte)}\n<p>${boutons}</p>`,
    });
  } catch (erreur) {
    // Un compte de test ne reçoit aucun e-mail : Telegram suffit alors à le prévenir
    if (!recuSurTelegram) throw erreur;
    console.error("E-mail de notification non envoyé (reçu sur Telegram) :", erreur);
  }
}
