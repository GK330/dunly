import "server-only";
import { aDesTesteurs, estTesteur, MESSAGE_ENVOI_TESTEUR } from "@/lib/acces";
import { CID_LOGO, habillerEmail, type Entreprise } from "@/lib/habillage-email";
import { echapperHtml } from "@/lib/html";
import { lireLogo } from "@/lib/logo-serveur";
import { adresseExpediteur, envoyerMessage, ErreurMessagerie, type PieceJointe } from "@/lib/messagerie";
import { creerClientAdmin } from "@/lib/supabase/admin";

export type Email = {
  // Identifiant du compte pour lequel le message part : un compte de test ne peut rien envoyer
  compte: string;
  destinataire: string;
  sujet: string;
  html: string;
  repondreA?: string;
  piecesJointes?: PieceJointe[];
  // E-mail destiné à un client : mis en page, avec le logo et les coordonnées en pied de page
  entreprise?: Entreprise;
};

export type Redirection = {
  active: boolean;
  adresse: string | null;
  bloque: boolean;
};

// Garde-fou : hors production, aucun e-mail ne doit atteindre une vraie adresse
// par accident. Tous les envois sont alors redirigés vers EMAIL_REDIRECTION, et
// bloqués si elle n'est pas définie. Pour envoyer réellement depuis sa machine,
// il faut le demander explicitement avec EMAIL_ENVOI_REEL=oui.
// Dans tous les cas, EMAIL_REDIRECTION, si elle est définie, active le mode d'essai.
export function lireRedirection(): Redirection {
  const production =
    process.env.VERCEL_ENV === "production" || process.env.EMAIL_ENVOI_REEL?.trim() === "oui";
  const adresse = process.env.EMAIL_REDIRECTION?.trim() || null;

  return {
    active: adresse !== null,
    adresse,
    bloque: !production && adresse === null,
  };
}

// La boîte de l'entreprise ne sert pas aux comptes de test : ni envoi à un client, ni notification
async function refuserCompteDeTest(compte: string): Promise<void> {
  if (!aDesTesteurs()) return;

  const { data, error } = await creerClientAdmin().auth.admin.getUserById(compte);
  if (error || !data.user) throw new Error("Compte expéditeur introuvable : envoi bloqué.");

  if (estTesteur(data.user.email)) throw new ErreurMessagerie(MESSAGE_ENVOI_TESTEUR);
}

// Tous les e-mails partent de la boîte Gmail de l'entreprise
export async function envoyerEmail(email: Email): Promise<void> {
  await refuserCompteDeTest(email.compte);

  const redirection = lireRedirection();

  if (redirection.bloque) {
    throw new Error(
      "Garde-fou : EMAIL_REDIRECTION doit être définie hors production. Envoi bloqué."
    );
  }

  const avertissement = redirection.active
    ? `<p style="padding:8px;background:#fef3c7;color:#92400e">Garde-fou : cet e-mail était destiné à ${echapperHtml(email.destinataire)}.</p>`
    : "";

  // Logo du compte expéditeur, glissé dans le message lui-même
  const logo = email.entreprise ? await lireLogo(creerClientAdmin(), email.compte) : null;

  await envoyerMessage({
    destinataire: redirection.adresse ?? email.destinataire,
    sujet: redirection.active ? `[Test → ${email.destinataire}] ${email.sujet}` : email.sujet,
    html: `${avertissement}${
      email.entreprise ? habillerEmail(email.html, email.entreprise, adresseExpediteur()) : email.html
    }`,
    repondreA: email.repondreA,
    piecesJointes: logo
      ? [
          ...(email.piecesJointes ?? []),
          {
            nom: logo.type === "image/png" ? "logo.png" : "logo.jpg",
            type: logo.type,
            contenu: logo.contenu,
            cid: CID_LOGO,
          },
        ]
      : email.piecesJointes,
  });
}
