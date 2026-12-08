import "server-only";
import { echapperHtml } from "@/lib/html";
import { envoyerMessage, type PieceJointe } from "@/lib/messagerie";

export type Email = {
  destinataire: string;
  sujet: string;
  html: string;
  repondreA?: string;
  pieceJointe?: PieceJointe;
};

export type Redirection = {
  active: boolean;
  adresse: string | null;
  bloque: boolean;
};

// Garde-fou : hors production, aucun e-mail ne doit atteindre une vraie adresse,
// qu'il s'agisse d'un client ou de l'utilisateur. Tous les envois sont alors
// redirigés vers EMAIL_REDIRECTION, et bloqués si elle n'est pas définie.
// En production, la même variable, si elle est définie, active un mode d'essai.
export function lireRedirection(): Redirection {
  const production = process.env.VERCEL_ENV === "production";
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
    html: `${avertissement}${email.html}`,
    repondreA: email.repondreA,
    pieceJointe: email.pieceJointe,
  });
}
