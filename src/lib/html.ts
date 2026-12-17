// Remplace les caractères spéciaux HTML : une donnée saisie par l'utilisateur
// ne doit jamais pouvoir injecter de balises dans l'e-mail
export function echapperHtml(texte: string): string {
  return texte
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Formule d'appel avec le nom du client : un message qui s'adresse à quelqu'un par son nom
// est bien moins souvent classé en indésirable qu'un « Bonjour, » anonyme
export function formuleAppel(client?: string | null): string {
  const nom = client?.trim();
  return nom ? `Bonjour ${nom},` : "Bonjour,";
}

// Objet de l'e-mail précédé du nom de l'entreprise, quand il est connu
export function sujetAvecEntreprise(entreprise: string | null | undefined, sujet: string): string {
  const nom = entreprise?.trim();
  return nom ? `${nom} - ${sujet}` : sujet.charAt(0).toUpperCase() + sujet.slice(1);
}

export function paragraphesHtml(texte: string): string {
  return texte
    .split(/\n{2,}/)
    .map((paragraphe) => `<p>${echapperHtml(paragraphe).replace(/\n/g, "<br>")}</p>`)
    .join("\n");
}
