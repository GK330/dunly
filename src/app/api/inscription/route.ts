import { peutCreerUnCompte } from "@/lib/acces";
import { lireInscription } from "@/lib/inscription";
import { verifierLogo } from "@/lib/logo";
import { enregistrerLogo } from "@/lib/logo-serveur";
import { reponseErreurBase } from "@/lib/reponses-api";
import { creerClientAdmin } from "@/lib/supabase/admin";
import { ErreurValidation } from "@/lib/validation";

// Création d'un compte : l'entreprise, son adresse, ses coordonnées et son logo.
// Aucun e-mail de confirmation : le compte est créé par le serveur, prêt à l'emploi.
export async function POST(request: Request) {
  try {
    let formulaire: FormData;
    try {
      formulaire = await request.formData();
    } catch {
      throw new ErreurValidation("Requête invalide ou logo trop lourd.");
    }

    const saisie = lireInscription({
      entreprise: formulaire.get("entreprise"),
      email: formulaire.get("email"),
      motDePasse: formulaire.get("motDePasse"),
      coordonnees: formulaire.get("coordonnees"),
    });

    const logo = formulaire.get("logo");
    if (!(logo instanceof File) || logo.size === 0) {
      throw new ErreurValidation("Ajoutez le logo de votre entreprise : il figure sur vos devis et vos factures.");
    }
    // Vérifié avant toute création : un logo refusé ne laisse aucun compte derrière lui
    verifierLogo(new Uint8Array(await logo.arrayBuffer()));

    const code = formulaire.get("code");
    if (!peutCreerUnCompte(saisie.email, typeof code === "string" ? code : "")) {
      return Response.json(
        { erreur: "Code d'invitation incorrect. Demandez-le à la personne qui vous a invité." },
        { status: 403 }
      );
    }

    const supabase = creerClientAdmin();

    const { data, error } = await supabase.auth.admin.createUser({
      email: saisie.email,
      password: saisie.motDePasse,
      email_confirm: true,
      // Marque posée par le serveur, que le compte ne peut pas modifier lui-même
      app_metadata: { invite: true },
    });

    if (error || !data.user) {
      if (error?.code === "email_exists" || error?.status === 422) {
        return Response.json(
          { erreur: "Un compte existe déjà avec cette adresse. Connectez-vous." },
          { status: 409 }
        );
      }
      throw error ?? new Error("Compte non créé.");
    }

    const userId = data.user.id;

    try {
      await enregistrerLogo(supabase, userId, logo);

      const { error: erreurParametres } = await supabase.from("parametres").upsert({
        user_id: userId,
        nom_affiche: saisie.entreprise,
        coordonnees: saisie.coordonnees,
        updated_at: new Date().toISOString(),
      });
      if (erreurParametres) throw erreurParametres;
    } catch (erreur) {
      // Compte à moitié créé : il est retiré pour que la personne puisse recommencer
      await supabase.auth.admin.deleteUser(userId);
      throw erreur;
    }

    return Response.json({ message: "Compte créé." }, { status: 201 });
  } catch (erreur) {
    return reponseErreurBase(erreur, "Erreur lors de la création du compte");
  }
}
