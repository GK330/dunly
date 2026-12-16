import "server-only";
import type { ClientAdmin } from "@/lib/supabase/admin";
import type { ClientServeur } from "@/lib/supabase/server";

export type Parametres = {
  nom_affiche: string;
  signature: string;
  coordonnees: string;
  // Modalités de paiement et mentions imprimées au bas des factures et des devis
  mentions_facture: string;
  taux_cotisations: number;
  validation_relances: boolean;
  // Rappel envoyé au client la veille de l'échéance
  rappel_veille: boolean;
  // RIB de l'entreprise, joint aux rappels : fichier du bucket privé « pieces-jointes »
  rib_chemin: string | null;
  rib_nom: string | null;
  rib_type: string | null;
};

// Valeurs utilisées tant que l'utilisateur n'a pas enregistré ses paramètres
export const PARAMETRES_PAR_DEFAUT: Parametres = {
  nom_affiche: "",
  signature: "",
  coordonnees: "",
  mentions_facture: "",
  taux_cotisations: 0.246,
  validation_relances: true,
  rappel_veille: false,
  rib_chemin: null,
  rib_nom: null,
  rib_type: null,
};

const COLONNES_DE_BASE = "nom_affiche, signature, coordonnees, taux_cotisations, validation_relances";
const COLONNES_0006 = `${COLONNES_DE_BASE}, mentions_facture`;

export const COLONNES_PARAMETRES = `${COLONNES_0006}, rappel_veille, rib_chemin, rib_nom, rib_type`;

// Avec le client serveur, la Row Level Security limite la lecture aux paramètres de l'utilisateur ;
// avec le client administrateur (tâches en arrière-plan), le filtre sur user_id est indispensable
export async function lireParametres(
  supabase: ClientServeur | ClientAdmin,
  userId: string
): Promise<Parametres> {
  let data: Partial<Parametres> | null = null;

  // Base pas encore mise à jour (scripts 0007 puis 0006) : les autres paramètres restent lisibles
  for (const colonnes of [COLONNES_PARAMETRES, COLONNES_0006, COLONNES_DE_BASE]) {
    const lecture = await supabase
      .from("parametres")
      .select(colonnes)
      .eq("user_id", userId)
      .maybeSingle();

    if (!lecture.error) {
      data = lecture.data as Partial<Parametres> | null;
      break;
    }
  }

  const parametres = { ...PARAMETRES_PAR_DEFAUT, ...(data ?? {}) } as Parametres;
  // Un numeric PostgreSQL peut arriver sous forme de chaîne selon la configuration de l'API
  parametres.taux_cotisations = Number(parametres.taux_cotisations);
  return parametres;
}

// Signature des relances : celle saisie par l'utilisateur, à défaut son nom
export function signatureRelances(parametres: Parametres): string {
  return parametres.signature.trim() || (parametres.nom_affiche.trim() ? `Cordialement,\n${parametres.nom_affiche.trim()}` : "");
}
