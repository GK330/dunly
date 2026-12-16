import "server-only";
import { CID_LOGO, habillerEmail, type Entreprise } from "@/lib/habillage-email";
import { echapperHtml } from "@/lib/html";
import { LOGO_EMAIL } from "@/lib/logo-email";
import { adresseExpediteur, envoyerMessage, type PieceJointe } from "@/lib/messagerie";

export type Email = {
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

// Tous les e-mails partent de la boîte Gmail de l'entreprise
export async function envoyerEmail(email: Email): Promise<void> {
  const redirection = lireRedirection();

  if (redirection.bloque) {
    throw new Error(
      "Garde-fou : EMAIL_REDIRECTION doit être définie hors production. Envoi bloqué."
    );
  }

  const avertissement = redirection.active
    ? `<p style="padding:8px;background:#fef3c7;color:#92400e">Garde-fou : cet e-mail était destiné à ${echapperHtml(email.destinataire)}.</p>`
    : "";

  await envoyerMessage({
    destinataire: redirection.adresse ?? email.destinataire,
    sujet: redirection.active ? `[Test → ${email.destinataire}] ${email.sujet}` : email.sujet,
    html: `${avertissement}${
      email.entreprise ? habillerEmail(email.html, email.entreprise, adresseExpediteur()) : email.html
    }`,
    repondreA: email.repondreA,
    piecesJointes: email.entreprise
      ? [
          ...(email.piecesJointes ?? []),
          {
            nom: "logo.jpg",
            type: "image/jpeg",
            contenu: Buffer.from(LOGO_EMAIL.base64, "base64"),
            cid: CID_LOGO,
          },
        ]
      : email.piecesJointes,
  });
}
