import "server-only";
import { estLectureFiable, type Extraction } from "@/lib/extraction";
import { extraireFacture } from "@/lib/extraire-facture";
import { aujourdhuiParis } from "@/lib/facture";
import { estReessayable, messageErreurIA } from "@/lib/ia";
import { extraireTextePdf } from "@/lib/pdf";
import { creerClientAdmin, type ClientAdmin } from "@/lib/supabase/admin";
import { attendreAvantNouvelleTentative, NOMBRE_TENTATIVES } from "@/lib/taches/reessais";
import { preparerRelances } from "@/lib/tournee-relances";

// Un PDF dont on ne tire presque aucun texte est probablement une image scannée
const TEXTE_MIN = 30;

class ErreurDefinitive extends Error {}

// Retrouve le client parmi ceux de l'utilisateur, par e-mail puis par nom ;
// à défaut, le crée avec les informations lues sur la facture
async function trouverOuCreerClient(
  supabase: ClientAdmin,
  userId: string,
  extraction: Extraction
): Promise<string | null> {
  if (extraction.client_email) {
    const { data } = await supabase
      .from("clients")
      .select("id")
      .eq("user_id", userId)
      .eq("email", extraction.client_email)
      .limit(1);
    if (data?.[0]) return data[0].id;
  }

  if (extraction.client_nom) {
    const { data } = await supabase
      .from("clients")
      .select("id")
      .eq("user_id", userId)
      .ilike("nom", extraction.client_nom.replace(/[%_\\]/g, "\\$&"))
      .limit(1);
    if (data?.[0]) return data[0].id;
  }

  if (!extraction.client_nom) return null;

  // Le traitement n'a pas de session : l'auteur est indiqué explicitement
  const { data: client, error } = await supabase
    .from("clients")
    .insert({ user_id: userId, nom: extraction.client_nom, email: extraction.client_email })
    .select("id")
    .single();

  if (error) throw error;
  return client.id;
}

// Lit le PDF d'une facture importée et enregistre les champs trouvés.
// Ne lève jamais d'erreur : un échec est enregistré sur la facture.
export async function analyserFacture(factureId: string): Promise<string> {
  // Traitement sans utilisateur connecté : client administrateur
  const supabase = creerClientAdmin();

  const { data: facture } = await supabase
    .from("factures")
    .select("id, user_id, fichier_chemin, etat_analyse")
    .eq("id", factureId)
    .maybeSingle();

  // Idempotence : une facture absente ou déjà lue n'est pas analysée une seconde fois
  if (!facture || facture.etat_analyse !== "en_cours" || !facture.fichier_chemin) {
    return "ignoré";
  }

  for (let tentative = 1; ; tentative++) {
    try {
      // 1. Extraction du texte du PDF
      const texte = await extraireTextePdf(supabase, facture.fichier_chemin);

      if (texte.length < TEXTE_MIN) {
        throw new ErreurDefinitive(
          "Ce PDF ne contient pas de texte lisible (document scanné ?). Saisissez la facture à la main."
        );
      }

      // 2. Lecture des champs par le modèle d'IA, vérifiés ensuite par le code
      const extraction = await extraireFacture(texte);

      // 3. Client retrouvé ou créé automatiquement
      const clientId = await trouverOuCreerClient(supabase, facture.user_id, extraction);

      // 4. Lecture fiable : la facture est validée et prend son statut tout de suite.
      // Sinon elle reste « À vérifier ». Dans les deux cas, l'utilisateur peut la corriger,
      // et aucune relance ne part sans sa validation (paramètre validation_relances).
      const enregistrer = (validee: boolean, champsAVerifier: string[]) =>
        supabase
          .from("factures")
          .update({
            client_id: clientId,
            numero: extraction.numero,
            montant_ttc: extraction.montant_ttc,
            emise_le: extraction.emise_le,
            echeance: extraction.echeance,
            brouillon: !validee,
            donnees_extraites: {
              ...extraction,
              champs_a_verifier: champsAVerifier,
              validee_automatiquement: validee,
              modele: process.env.AI_MODEL,
            },
            etat_analyse: "prete",
            message_erreur: null,
          })
          .eq("id", facture.id);

      const fiable = clientId !== null && estLectureFiable(extraction);
      let { error } = await enregistrer(fiable, extraction.champs_a_verifier);

      // Numéro déjà utilisé (le même PDF déposé deux fois ?) : la facture reste à vérifier
      if (fiable && error?.code === "23505") {
        ({ error } = await enregistrer(false, ["numéro (déjà utilisé par une autre facture)"]));
      }

      if (error) throw error;

      // Facture validée et déjà en retard : sa relance est préparée tout de suite.
      // Un échec ici n'annule pas la lecture : la tournée du lendemain prendra le relais.
      if (fiable) {
        try {
          await preparerRelances(supabase, aujourdhuiParis(), {
            factureId: facture.id,
            immediat: true,
          });
        } catch (erreur) {
          console.error("Préparation immédiate de la relance impossible :", erreur);
        }
      }

      return fiable ? "validée" : "à vérifier";
    } catch (erreur) {
      console.error(`Échec de la lecture du PDF (tentative ${tentative}) :`, erreur);

      const definitive = erreur instanceof ErreurDefinitive;

      // Erreur passagère et tentatives restantes : nouvelle tentative après une pause
      if (!definitive && estReessayable(erreur) && tentative < NOMBRE_TENTATIVES) {
        await attendreAvantNouvelleTentative(tentative);
        continue;
      }

      // Erreur définitive ou dernière tentative : on enregistre l'échec
      await supabase
        .from("factures")
        .update({
          etat_analyse: "erreur",
          message_erreur: definitive ? erreur.message : messageErreurIA(erreur),
        })
        .eq("id", facture.id);

      return "erreur";
    }
  }
}
