import { reponseErreurBase, reponseNonConnecte } from "@/lib/reponses-api";
import { creerClientAdmin } from "@/lib/supabase/admin";
import { creerClientServeur } from "@/lib/supabase/server";
import { enregistrerLiaison } from "@/lib/taches/telegram";
import { brancherWebhook, creerCodeLiaison, jetonTelegram, lireNomDuBot } from "@/lib/telegram";

// Prépare le lien qui ouvre le bot dans Telegram et relie la conversation au compte connecté
export async function POST() {
  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return reponseNonConnecte("relier Telegram");

  const jeton = jetonTelegram();
  if (!jeton) {
    return Response.json(
      { erreur: "Telegram n’est pas configuré : renseignez TELEGRAM_BOT_TOKEN." },
      { status: 503 }
    );
  }

  try {
    // Sans effet en local : c'est le site en ligne qui reçoit les messages du bot
    await brancherWebhook();
    const bot = await lireNomDuBot();

    return Response.json({ lien: `https://t.me/${bot}?start=${creerCodeLiaison(user.id, jeton)}` });
  } catch (erreur) {
    return reponseErreurBase(erreur, "Erreur lors de la préparation du lien Telegram");
  }
}

export async function DELETE() {
  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return reponseNonConnecte("délier Telegram");

  try {
    await enregistrerLiaison(creerClientAdmin(), user.id, null);

    return Response.json({ message: "Telegram est délié." });
  } catch (erreur) {
    return reponseErreurBase(erreur, "Erreur lors de la suppression de la liaison Telegram");
  }
}
