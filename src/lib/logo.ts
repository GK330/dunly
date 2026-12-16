import { ErreurValidation } from "@/lib/validation";

// Logo de l'entreprise : imprimé sur les devis et les factures, et placé au bas des e-mails.
// Logique sans dépendance au serveur.

export const TAILLE_MAX_LOGO = 1024 * 1024;
export const TYPES_LOGO = ["image/jpeg", "image/png"];

export type TypeLogo = "image/jpeg" | "image/png";

// Un seul logo par compte, toujours au même endroit du dossier privé de l'utilisateur
export function cheminLogo(userId: string): string {
  return `${userId}/logo/logo`;
}

const SIGNATURE_PNG = [0x89, 0x50, 0x4e, 0x47];
const SIGNATURE_JPEG = [0xff, 0xd8, 0xff];

// Le type est lu dans le fichier lui-même : celui annoncé par le navigateur peut être faux
export function typeDuLogo(contenu: Uint8Array): TypeLogo | null {
  const commencePar = (signature: number[]) => signature.every((octet, rang) => contenu[rang] === octet);

  if (commencePar(SIGNATURE_PNG)) return "image/png";
  if (commencePar(SIGNATURE_JPEG)) return "image/jpeg";
  return null;
}

export function verifierLogo(contenu: Uint8Array): TypeLogo {
  if (contenu.length === 0) throw new ErreurValidation("Choisissez le logo de votre entreprise.");
  if (contenu.length > TAILLE_MAX_LOGO) throw new ErreurValidation("Le logo ne doit pas dépasser 1 Mo.");

  const type = typeDuLogo(contenu);
  if (!type) throw new ErreurValidation("Le logo doit être une image JPG ou PNG.");

  return type;
}
