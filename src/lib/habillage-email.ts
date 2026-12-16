import { echapperHtml } from "@/lib/html";
import { LOGO_EMAIL } from "@/lib/logo-email";

// Présentation des e-mails envoyés aux clients : mise en page sobre et pied de page
// avec le logo, le nom et les coordonnées de l'entreprise (saisis dans les paramètres).

// Le logo voyage dans l'e-mail lui-même, et le message y fait référence par cet identifiant :
// il s'affiche sans que le client ait à autoriser les images distantes
export const CID_LOGO = "logo@dunly";

export type Entreprise = { nom: string; coordonnees: string };

const LARGEUR_LOGO = 110;

export function habillerEmail(html: string, entreprise: Entreprise, adresseContact: string | null) {
  const nom = entreprise.nom.trim();
  const lignes = entreprise.coordonnees
    .split("\n")
    .map((ligne) => ligne.trim())
    .filter(Boolean);

  // L'adresse de la boîte complète les coordonnées si elle n'y figure pas déjà
  if (adresseContact && !entreprise.coordonnees.toLowerCase().includes(adresseContact.toLowerCase())) {
    lignes.push(adresseContact);
  }

  const hauteurLogo = Math.round((LARGEUR_LOGO * LOGO_EMAIL.hauteur) / LOGO_EMAIL.largeur);

  return [
    `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#1f2937;max-width:600px">`,
    html,
    `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:28px;border-top:2px solid #f97316;padding-top:16px;width:100%">`,
    "<tr>",
    `<td style="width:${LARGEUR_LOGO + 18}px;vertical-align:middle"><img src="cid:${CID_LOGO}" width="${LARGEUR_LOGO}" height="${hauteurLogo}" alt="${echapperHtml(nom || "Logo")}" style="display:block;border:0"></td>`,
    `<td style="vertical-align:middle;font-size:13px;line-height:1.5;color:#4b5563">`,
    nom ? `<strong style="font-size:15px;color:#111827">${echapperHtml(nom)}</strong><br>` : "",
    lignes.map(echapperHtml).join("<br>"),
    "</td>",
    "</tr>",
    "</table>",
    "</div>",
  ].join("\n");
}
