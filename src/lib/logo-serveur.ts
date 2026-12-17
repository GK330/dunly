import "server-only";
import { cheminLogo, typeDuLogo, verifierLogo, type TypeLogo } from "@/lib/logo";
import { LOGO_EMAIL } from "@/lib/logo-email";
import { BUCKET_PIECES_JOINTES } from "@/lib/pieces-jointes";
import type { ClientAdmin } from "@/lib/supabase/admin";
import type { ClientServeur } from "@/lib/supabase/server";

export type LogoEntreprise = { contenu: Buffer; type: TypeLogo };

// Compte créé avant l'inscription avec logo : le logo d'origine reste utilisé
const LOGO_PAR_DEFAUT: LogoEntreprise = {
  contenu: Buffer.from(LOGO_EMAIL.base64, "base64"),
  type: "image/jpeg",
};

export async function lireLogo(
  supabase: ClientAdmin | ClientServeur,
  userId: string
): Promise<LogoEntreprise> {
  const { data } = await supabase.storage.from(BUCKET_PIECES_JOINTES).download(cheminLogo(userId));
  if (!data) return LOGO_PAR_DEFAUT;

  const contenu = Buffer.from(await data.arrayBuffer());
  const type = typeDuLogo(contenu);

  return type ? { contenu, type } : LOGO_PAR_DEFAUT;
}

// Dépôt par le serveur, après vérification du compte : le fichier remplace le précédent
export async function enregistrerLogo(supabase: ClientAdmin, userId: string, fichier: File): Promise<void> {
  const contenu = Buffer.from(await fichier.arrayBuffer());
  const type = verifierLogo(contenu);

  const { error } = await supabase.storage
    .from(BUCKET_PIECES_JOINTES)
    .upload(cheminLogo(userId), contenu, { contentType: type, upsert: true });

  if (error) throw error;
}
