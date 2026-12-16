import { aujourdhuiParis, formaterDate, formaterMontant } from "@/lib/facture";
import { messageErreurIA } from "@/lib/ia";
import { assemblerBrouillon, CONSIGNE_MAX, nombresInconnus, TEXTE_MAX } from "@/lib/message-libre";
import { calculerReglement } from "@/lib/paiements";
import { lireParametres, signatureRelances } from "@/lib/parametres";
import { redigerMessage, type ContexteMessage } from "@/lib/rediger-message";
import { reponseErreurBase, reponseIntrouvable, reponseNonConnecte } from "@/lib/reponses-api";
import { creerClientServeur } from "@/lib/supabase/server";
import { ErreurValidation, estUuid, lireCorps } from "@/lib/validation";

export const maxDuration = 60;

type FactureDuClient = {
  id: string;
  numero: string | null;
  objet: string | null;
  montant_ttc: number | null;
  emise_le: string | null;
  echeance: string | null;
  statut: string;
};

function texteFacultatif(valeur: unknown, champ: string, max: number): string {
  const texte = typeof valeur === "string" ? valeur.trim() : "";
  if (texte.length > max) {
    throw new ErreurValidation(`${champ} ne doit pas dépasser ${max} caractères.`);
  }
  return texte;
}

// Assistant de rédaction : propose un objet et un message, à relire avant l'envoi. Rien n'est envoyé.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return reponseNonConnecte("utiliser l'assistant");
  if (!estUuid(id)) return reponseIntrouvable("Client");

  let consigne: string;
  let brouillon: string;
  let contexte: ContexteMessage;
  let signature: string;

  try {
    const corps = await lireCorps(request);
    consigne = texteFacultatif(corps.consigne, "Votre demande", CONSIGNE_MAX);
    brouillon = texteFacultatif(corps.brouillon, "Le brouillon", TEXTE_MAX);

    if (!consigne && !brouillon) {
      throw new ErreurValidation("Dites en quelques mots ce que vous voulez écrire.");
    }

    // Avec la session de l'utilisateur : la Row Level Security garantit que le client est le sien
    const { data: client } = await supabase
      .from("clients")
      .select("id, nom")
      .eq("id", id)
      .maybeSingle<{ id: string; nom: string }>();

    if (!client) return reponseIntrouvable("Client");

    const [parametres, { data: donneesFactures }] = await Promise.all([
      lireParametres(supabase, user.id),
      supabase
        .from("factures")
        .select("id, numero, objet, montant_ttc, emise_le, echeance, statut")
        .eq("client_id", id)
        .eq("brouillon", false)
        .order("emise_le", { ascending: false })
        .limit(10),
    ]);

    const factures = (donneesFactures ?? []) as FactureDuClient[];
    const { data: paiements } =
      factures.length > 0
        ? await supabase
            .from("paiements")
            .select("facture_id, montant")
            .in("facture_id", factures.map((facture) => facture.id))
        : { data: [] };

    const aujourdhui = aujourdhuiParis();
    signature = signatureRelances(parametres);

    contexte = {
      entreprise: parametres.nom_affiche.trim(),
      client: client.nom,
      factures: factures.map((facture) => {
        const reglement = calculerReglement(
          facture.montant_ttc,
          (paiements ?? []).filter((paiement) => paiement.facture_id === facture.id)
        );

        return {
          numero: facture.numero ?? "",
          objet: facture.objet,
          montant: formaterMontant(facture.montant_ttc),
          emise_le: formaterDate(facture.emise_le),
          echeance: formaterDate(facture.echeance),
          etat: reglement.soldee
            ? "entièrement réglée"
            : facture.echeance && facture.echeance < aujourdhui
              ? "en retard de paiement"
              : "en attente de paiement",
          deja_regle: formaterMontant(reglement.regle),
          reste_a_payer: formaterMontant(reglement.reste),
        };
      }),
    };
  } catch (erreur) {
    return reponseErreurBase(erreur, "Erreur lors de la préparation de l'assistant");
  }

  try {
    const redaction = await redigerMessage(contexte, consigne, brouillon || null);

    // Garde-fou : un nombre que l'IA a écrit sans qu'il figure dans les données est signalé
    const inconnus = nombresInconnus(
      `${redaction.sujet}\n${redaction.corps}`,
      `${JSON.stringify(contexte)}\n${consigne}\n${brouillon}`
    );

    return Response.json({
      sujet: redaction.sujet,
      texte: assemblerBrouillon(contexte.client, redaction.corps, signature),
      avertissement:
        inconnus.length > 0
          ? `À vérifier : l'assistant a écrit ${inconnus.length > 1 ? "des nombres" : "un nombre"} qui ne ${inconnus.length > 1 ? "viennent" : "vient"} pas de vos données (${inconnus.join(", ")}).`
          : null,
    });
  } catch (erreur) {
    console.error("Rédaction du message par l'IA impossible :", erreur);
    return Response.json({ erreur: `${messageErreurIA(erreur)} Réessayez dans un instant.` }, { status: 502 });
  }
}
