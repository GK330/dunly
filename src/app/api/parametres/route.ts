import { COLONNES_PARAMETRES } from "@/lib/parametres";
import { reponseErreurBase, reponseNonConnecte } from "@/lib/reponses-api";
import { creerClientServeur } from "@/lib/supabase/server";
import { ErreurValidation, lireCorps } from "@/lib/validation";

function texteLimite(valeur: unknown, champ: string, max: number): string {
  const texte = typeof valeur === "string" ? valeur.trim() : "";
  if (texte.length > max) {
    throw new ErreurValidation(`${champ} ne doit pas dépasser ${max} caractères.`);
  }
  return texte;
}

export async function PUT(request: Request) {
  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return reponseNonConnecte("modifier vos paramètres");
  }

  try {
    const corps = await lireCorps(request);
    const nom_affiche = texteLimite(corps.nom_affiche, "Le nom affiché", 100);
    const signature = texteLimite(corps.signature, "La signature", 500);
    const coordonnees = texteLimite(corps.coordonnees, "Les coordonnées", 500);
    const mentions_facture = texteLimite(corps.mentions_facture, "Les modalités de paiement", 600);

    // Le taux est saisi en pourcentage (24,6) et enregistré en fraction (0.246)
    const pourcentage = Number(String(corps.taux_cotisations ?? "").replace(",", "."));
    if (!Number.isFinite(pourcentage) || pourcentage < 0 || pourcentage >= 100) {
      throw new ErreurValidation("La part à mettre de côté doit être comprise entre 0 et 100 %.");
    }
    const taux_cotisations = Math.round(pourcentage * 100) / 10000;

    if (typeof corps.validation_relances !== "boolean") {
      throw new ErreurValidation("Réglage de validation des relances invalide.");
    }
    const validation_relances = corps.validation_relances;

    // Réglage ajouté par le script 0007 : il n'est écrit que s'il est envoyé
    if (corps.rappel_veille !== undefined && typeof corps.rappel_veille !== "boolean") {
      throw new ErreurValidation("Réglage du rappel d'échéance invalide.");
    }
    const rappel = corps.rappel_veille === undefined ? {} : { rappel_veille: corps.rappel_veille };

    // Une seule ligne par utilisateur : création ou mise à jour
    const { data, error } = await supabase
      .from("parametres")
      .upsert({
        user_id: user.id,
        nom_affiche,
        signature,
        coordonnees,
        mentions_facture,
        taux_cotisations,
        validation_relances,
        ...rappel,
        updated_at: new Date().toISOString(),
      })
      .select(COLONNES_PARAMETRES)
      .single();

    if (error) throw error;

    return Response.json(data);
  } catch (erreur) {
    return reponseErreurBase(erreur, "Erreur lors de l'enregistrement des paramètres");
  }
}
