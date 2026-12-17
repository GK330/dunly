import { lireLogo, enregistrerLogo } from "@/lib/logo-serveur";
import { reponseErreurBase, reponseNonConnecte } from "@/lib/reponses-api";
import { creerClientAdmin } from "@/lib/supabase/admin";
import { creerClientServeur } from "@/lib/supabase/server";
import { ErreurValidation } from "@/lib/validation";

// Logo actuel du compte, affiché dans les paramètres
export async function GET() {
  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return reponseNonConnecte("voir votre logo");

  const logo = await lireLogo(creerClientAdmin(), user.id);

  return new Response(new Uint8Array(logo.contenu), {
    headers: { "Content-Type": logo.type, "Cache-Control": "private, no-store" },
  });
}

export async function POST(request: Request) {
  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return reponseNonConnecte("changer votre logo");

  try {
    let fichier: FormDataEntryValue | null;
    try {
      fichier = (await request.formData()).get("fichier");
    } catch {
      throw new ErreurValidation("Requête invalide ou logo trop lourd.");
    }

    if (!(fichier instanceof File)) throw new ErreurValidation("Choisissez le logo de votre entreprise.");

    // Le chemin est construit à partir du compte connecté : personne ne peut viser le logo d'un autre
    await enregistrerLogo(creerClientAdmin(), user.id, fichier);

    return Response.json({ message: "Logo enregistré." });
  } catch (erreur) {
    return reponseErreurBase(erreur, "Erreur lors de l'enregistrement du logo");
  }
}
