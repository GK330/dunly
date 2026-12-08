import { envoyerEmail } from "@/lib/email";
import { formaterDate, formaterMontant } from "@/lib/facture";
import { ErreurMessagerie } from "@/lib/messagerie";
import { lireParametres, signatureRelances } from "@/lib/parametres";
import {
  composerEmailRecu,
  estModePaiement,
  numeroRecuSuivant,
  prefixeRecu,
  type DonneesRecu,
  type ModePaiement,
} from "@/lib/recu";
import { genererPdfRecu } from "@/lib/recu-pdf";
import { reponseErreurBase, reponseIntrouvable, reponseNonConnecte } from "@/lib/reponses-api";
import { creerClientServeur, type ClientServeur } from "@/lib/supabase/server";
import { ErreurValidation, estUuid, lireCorps } from "@/lib/validation";

export const maxDuration = 60;

type Contexte = { params: Promise<{ id: string }> };

type FacturePayee = {
  id: string;
  user_id: string;
  numero: string;
  montant_ttc: number;
  emise_le: string;
  statut: string;
  payee_le: string | null;
  brouillon: boolean;
  mode_paiement: ModePaiement | null;
  recu_numero: string | null;
  clients: { nom: string; email: string | null } | null;
};

// Avec la session de l'utilisateur : la Row Level Security garantit que la facture est la sienne
async function chargerFacturePayee(supabase: ClientServeur, id: string): Promise<FacturePayee | null> {
  const { data } = await supabase
    .from("factures")
    .select(
      "id, user_id, numero, montant_ttc, emise_le, statut, payee_le, brouillon, mode_paiement, recu_numero, clients(nom, email)"
    )
    .eq("id", id)
    .maybeSingle();

  return data as unknown as FacturePayee | null;
}

// Dernier numéro de reçu attribué dans l'année du paiement
async function dernierNumeroRecu(supabase: ClientServeur, annee: number): Promise<string | null> {
  const { data } = await supabase
    .from("factures")
    .select("recu_numero")
    .like("recu_numero", `${prefixeRecu(annee)}%`)
    .order("recu_numero", { ascending: false })
    .limit(1);

  return data?.[0]?.recu_numero ?? null;
}

async function donneesDuRecu(
  supabase: ClientServeur,
  facture: FacturePayee,
  mode: ModePaiement,
  numeroRecu: string
): Promise<DonneesRecu> {
  const parametres = await lireParametres(supabase, facture.user_id);

  return {
    numeroRecu,
    emetteur: parametres.nom_affiche.trim(),
    coordonnees: parametres.coordonnees.trim(),
    client: facture.clients?.nom ?? "",
    clientEmail: facture.clients?.email ?? null,
    numeroFacture: facture.numero,
    dateFacture: formaterDate(facture.emise_le),
    montant: formaterMontant(Number(facture.montant_ttc)),
    mode,
    datePaiement: formaterDate(facture.payee_le),
    signature: signatureRelances(parametres),
  };
}

function anneeDuPaiement(facture: FacturePayee): number {
  return Number((facture.payee_le ?? new Date().toISOString()).slice(0, 4));
}

// Aperçu du reçu en PDF, sans rien enregistrer ni envoyer
export async function GET(request: Request, { params }: Contexte) {
  const { id } = await params;

  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return reponseNonConnecte("voir un reçu");
  if (!estUuid(id)) return reponseIntrouvable("Facture");

  const facture = await chargerFacturePayee(supabase, id);
  if (!facture || facture.brouillon || facture.statut !== "payee") {
    return reponseIntrouvable("Reçu");
  }

  const modeDemande = new URL(request.url).searchParams.get("mode");
  const mode = estModePaiement(modeDemande) ? modeDemande : (facture.mode_paiement ?? "virement");

  // Tant que le reçu n'est pas envoyé, l'aperçu montre le numéro qu'il recevra
  const annee = anneeDuPaiement(facture);
  const numero =
    facture.recu_numero ?? numeroRecuSuivant(annee, await dernierNumeroRecu(supabase, annee));

  const pdf = await genererPdfRecu(await donneesDuRecu(supabase, facture, mode, numero));

  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="recu-${numero}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}

// Envoi du reçu au client : le numéro est attribué, le PDF part en pièce jointe
export async function POST(request: Request, { params }: Contexte) {
  const { id } = await params;

  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return reponseNonConnecte("envoyer un reçu");
  if (!estUuid(id)) return reponseIntrouvable("Facture");

  let facture: FacturePayee;
  let mode: ModePaiement;
  let numero: string;

  try {
    const corps = await lireCorps(request);
    if (!estModePaiement(corps.mode_paiement)) {
      throw new ErreurValidation("Choisissez le mode de paiement.");
    }
    mode = corps.mode_paiement;

    const trouvee = await chargerFacturePayee(supabase, id);
    if (!trouvee) return reponseIntrouvable("Facture");
    facture = trouvee;

    if (facture.brouillon || facture.statut !== "payee") {
      throw new ErreurValidation("Le reçu ne s'envoie que pour une facture marquée payée.");
    }
    if (!facture.clients?.email) {
      throw new ErreurValidation("Ce client n'a pas d'adresse e-mail : ajoutez-la sur sa fiche.");
    }

    // Numéro attribué une seule fois. L'index unique refuse un doublon : on prend alors le suivant.
    numero = facture.recu_numero ?? "";
    for (let essai = 0; !numero && essai < 3; essai++) {
      const annee = anneeDuPaiement(facture);
      const candidat = numeroRecuSuivant(annee, await dernierNumeroRecu(supabase, annee));
      const { error } = await supabase
        .from("factures")
        .update({ recu_numero: candidat })
        .eq("id", id)
        .is("recu_numero", null);

      if (!error) numero = candidat;
      else if (error.code !== "23505") throw error;
    }
    if (!numero) throw new Error("Attribution du numéro de reçu impossible.");

    const { error } = await supabase.from("factures").update({ mode_paiement: mode }).eq("id", id);
    if (error) throw error;
  } catch (erreur) {
    return reponseErreurBase(erreur, "Erreur lors de la préparation du reçu");
  }

  try {
    const donnees = await donneesDuRecu(supabase, facture, mode, numero);
    const pdf = await genererPdfRecu(donnees);
    const email = composerEmailRecu(donnees);

    await envoyerEmail({
      destinataire: facture.clients!.email!,
      sujet: email.sujet,
      html: email.html,
      pieceJointe: {
        nom: `recu-${numero}.pdf`,
        type: "application/pdf",
        contenu: Buffer.from(pdf),
      },
    });
  } catch (erreur) {
    console.error("Envoi du reçu impossible :", erreur);
    return Response.json(
      {
        erreur:
          erreur instanceof ErreurMessagerie
            ? erreur.message
            : "L'envoi du reçu a échoué. Réessayez dans quelques instants.",
      },
      { status: 502 }
    );
  }

  await supabase.from("factures").update({ recu_envoye_le: new Date().toISOString() }).eq("id", id);

  return Response.json({ message: `Reçu ${numero} envoyé à ${facture.clients!.email}.` });
}
