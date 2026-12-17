import { ErreurValidation } from "@/lib/validation";

// Relances et envois par WhatsApp : l'application prépare le message, l'utilisateur l'envoie
// lui-même depuis son WhatsApp. Aucun message ne part automatiquement.

// Téléphone au format international, sans espaces : +22890123456. Vide : null.
export function telephoneFacultatif(valeur: unknown): string | null {
  const brut = typeof valeur === "string" ? valeur.trim() : "";
  if (!brut) return null;

  // « 00 228 … » équivaut à « +228 … »
  const texte = brut.replace(/[\s.\-()]/g, "").replace(/^00/, "+");

  if (!/^\+[1-9]\d{7,14}$/.test(texte)) {
    throw new ErreurValidation(
      "Le téléphone doit être au format international, par exemple +228 90 12 34 56."
    );
  }

  return texte;
}

// +22890123456 → +228 90 12 34 56 (indicatif à trois chiffres pour l'Afrique de l'Ouest,
// deux pour la France ; ailleurs le numéro reste groupé par deux après le « + »)
export function formaterTelephone(telephone: string): string {
  const chiffres = telephone.replace(/^\+/, "");
  const tailleIndicatif = chiffres.startsWith("33") ? 2 : 3;
  const indicatif = chiffres.slice(0, tailleIndicatif);
  const reste = chiffres.slice(tailleIndicatif);

  // La France écrit un premier chiffre seul : +33 6 39 98 00 00
  const groupes = chiffres.startsWith("33")
    ? [reste.slice(0, 1), ...(reste.slice(1).match(/\d{1,2}/g) ?? [])]
    : (reste.match(/\d{1,2}/g) ?? []);

  return `+${indicatif} ${groupes.join(" ")}`.trim();
}

// Lien qui ouvre WhatsApp sur la conversation du client, message déjà écrit
export function lienWhatsApp(telephone: string, message: string): string {
  return `https://wa.me/${telephone.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;
}
