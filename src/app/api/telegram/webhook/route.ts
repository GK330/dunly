import { creerClientAdmin } from "@/lib/supabase/admin";
import {
  enregistrerLiaison,
  envoyerResume,
  validerDepuisTelegram,
} from "@/lib/taches/telegram";
import {
  appelerTelegram,
  composerMessage,
  envoyerTelegram,
  jetonTelegram,
  lireCodeLiaison,
  lireLiaison,
  PREFIXE_VALIDER,
  retirerActions,
  secretsIdentiques,
  secretWebhook,
  type Clavier,
} from "@/lib/telegram";
import { estUuid } from "@/lib/validation";

export const maxDuration = 60;

type Message = { message_id: number; chat: { id: number; type: string }; text?: string; reply_markup?: Clavier };
type MiseAJour = {
  message?: Message;
  callback_query?: { id: string; data?: string; message?: Message };
};

// Messages reçus par le bot. Telegram joint le secret donné à l'enregistrement du webhook :
// tout autre appel est refusé.
export async function POST(request: Request) {
  const jeton = jetonTelegram();

  if (!jeton) {
    return Response.json({ erreur: "Configuration incomplète." }, { status: 500 });
  }

  if (!secretsIdentiques(request.headers.get("x-telegram-bot-api-secret-token"), secretWebhook(jeton))) {
    return Response.json({ erreur: "Accès refusé." }, { status: 401 });
  }

  const miseAJour = (await request.json().catch(() => null)) as MiseAJour | null;

  try {
    if (miseAJour?.callback_query) {
      await traiterBouton(miseAJour.callback_query);
    } else if (miseAJour?.message?.text && miseAJour.message.chat.type === "private") {
      await traiterMessage(miseAJour.message, jeton);
    }
  } catch (erreur) {
    // Toujours répondre 200 : sinon Telegram renvoie le même message en boucle
    console.error("Traitement du message Telegram impossible :", erreur);
  }

  return Response.json({ ok: true });
}

async function traiterMessage(message: Message, jeton: string) {
  const chatId = String(message.chat.id);
  const [commande, argument] = (message.text ?? "").trim().split(/\s+/, 2);
  const supabase = creerClientAdmin();

  if (commande === "/start" && argument) {
    const userId = lireCodeLiaison(argument, jeton);

    if (!userId) {
      await envoyerTelegram(
        chatId,
        composerMessage(
          "Lien expiré",
          "Retournez dans Dunly, Paramètres, puis appuyez de nouveau sur « Relier Telegram »."
        )
      );
      return;
    }

    await enregistrerLiaison(supabase, userId, { chat_id: chatId });
    await envoyerTelegram(
      chatId,
      composerMessage(
        "Telegram est relié à Dunly ✅",
        [
          "Vous recevrez ici :",
          "• les réponses de vos clients",
          "• les relances à valider, avec un bouton pour le faire d’ici",
          "• un point chaque matin : retards, échéances, encaissements",
          "Envoyez /resume pour recevoir le point tout de suite.",
        ].join("\n")
      )
    );
    return;
  }

  if (commande === "/resume") {
    const userId = await trouverCompte(chatId);

    if (!userId) {
      await envoyerTelegram(chatId, composerMessage("Compte non relié", "Reliez d’abord Telegram depuis les paramètres de Dunly."));
      return;
    }

    if (!(await envoyerResume(supabase, userId, chatId))) {
      await envoyerTelegram(chatId, composerMessage("Rien à signaler", "Aucun retard, aucune relance à valider, aucune échéance cette semaine."));
    }
    return;
  }

  await envoyerTelegram(
    chatId,
    composerMessage("Dunly", "Pour relier ce Telegram à votre compte, ouvrez Dunly, Paramètres, puis « Relier Telegram ».\n\nDéjà relié ? Envoyez /resume pour recevoir votre point.")
  );
}

// Compte relié à une conversation (peu de comptes : un parcours suffit)
async function trouverCompte(chatId: string): Promise<string | null> {
  const supabase = creerClientAdmin();

  for (let page = 1; ; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;

    const compte = data.users.find((c) => lireLiaison(c.app_metadata)?.chat_id === chatId);
    if (compte) return compte.id;
    if (data.users.length < 200) return null;
  }
}

async function traiterBouton(bouton: NonNullable<MiseAJour["callback_query"]>) {
  const donnees = bouton.data ?? "";
  const message = bouton.message;
  let resultat = { faite: false, message: "Action inconnue." };

  if (message && donnees.startsWith(PREFIXE_VALIDER)) {
    const relanceId = donnees.slice(PREFIXE_VALIDER.length);

    if (estUuid(relanceId)) {
      resultat = await validerDepuisTelegram(creerClientAdmin(), relanceId, String(message.chat.id));
    }
  }

  await appelerTelegram("answerCallbackQuery", {
    callback_query_id: bouton.id,
    text: resultat.message,
    show_alert: !resultat.faite,
  });

  if (message && resultat.faite) {
    // Le bouton disparaît et le résultat reste écrit dans la conversation
    await appelerTelegram("editMessageReplyMarkup", {
      chat_id: message.chat.id,
      message_id: message.message_id,
      reply_markup: retirerActions(message.reply_markup),
    });
    await envoyerTelegram(String(message.chat.id), composerMessage(resultat.message, "").trim());
  }
}
