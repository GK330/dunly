import "server-only";
import { lireLogo } from "@/lib/logo-serveur";
import { genererPdfDocument } from "@/lib/document-pdf";
import { lireEcheancierSaisi, type Tranche } from "@/lib/echeancier";
import { COLONNES_FACTURE, formaterDate, LIMITES, type Facture } from "@/lib/facture";
import {
  lireLignes,
  numeroSuivant,
  prefixeNumero,
  totalLignes,
  type Ligne,
  type TypeDocument,
} from "@/lib/lignes";
import { lireParametres } from "@/lib/parametres";
import type { ClientServeur } from "@/lib/supabase/server";
import { dateObligatoire, ErreurValidation, estUuid } from "@/lib/validation";
import { formaterTelephone } from "@/lib/whatsapp";

// Factures et devis créés dans l'application : validation de la saisie, numérotation, PDF.

export type ClientDocument = { id: string; nom: string; email: string | null; telephone: string | null };

export type SaisieDocument = {
  client: ClientDocument;
  // Vide : le numéro suivant est attribué automatiquement
  numero: string | null;
  objet: string | null;
  emisLe: string;
  // Échéance d'une facture, ou fin de validité d'un devis
  limite: string;
  // Facture payée en plusieurs fois (null : en une fois, et toujours pour un devis)
  echeancier: Tranche[] | null;
  lignes: Ligne[];
  total: number;
};

const LIBELLES_LIMITE = { facture: "L'échéance", devis: "La date de validité" };

export async function lireSaisieDocument(
  supabase: ClientServeur,
  corps: Record<string, unknown>,
  type: TypeDocument
): Promise<SaisieDocument> {
  if (!estUuid(corps.client_id)) {
    throw new ErreurValidation("Choisissez le client.");
  }

  const numero = typeof corps.numero === "string" ? corps.numero.trim() : "";
  if (numero.length > LIMITES.numeroMax) {
    throw new ErreurValidation(`Le numéro ne doit pas dépasser ${LIMITES.numeroMax} caractères.`);
  }

  const objet = typeof corps.objet === "string" ? corps.objet.trim() : "";
  if (objet.length > 200) {
    throw new ErreurValidation("L'objet ne doit pas dépasser 200 caractères.");
  }

  const emisLe = dateObligatoire(corps.emis_le, "La date d'émission");
  const lignes = lireLignes(corps.lignes);
  const total = totalLignes(lignes);

  // Paiement en plusieurs fois : l'échéance est la première de l'échéancier
  const echeancier = type === "facture" ? lireEcheancierSaisi(corps.echeancier, total, emisLe) : null;
  const limite = echeancier ? echeancier[0].date : dateObligatoire(corps.limite, LIBELLES_LIMITE[type]);
  if (limite < emisLe) {
    throw new ErreurValidation(`${LIBELLES_LIMITE[type]} ne peut pas précéder la date d'émission.`);
  }

  // Le client doit appartenir à l'utilisateur : la session filtre la lecture
  const { data: client } = await supabase
    .from("clients")
    .select("id, nom, email, telephone")
    .eq("id", corps.client_id)
    .maybeSingle<ClientDocument>();

  if (!client) {
    throw new ErreurValidation("Client introuvable.");
  }

  return {
    client,
    numero: numero || null,
    objet: objet || null,
    emisLe,
    limite,
    echeancier,
    lignes,
    total,
  };
}

const TABLES = { facture: "factures", devis: "devis" } as const;

// Numéro qui suit le dernier de l'année d'émission : FAC-2026-003, DEV-2026-001
export async function numeroAutomatique(
  supabase: ClientServeur,
  type: TypeDocument,
  emisLe: string
): Promise<string> {
  const annee = Number(emisLe.slice(0, 4));

  const { data } = await supabase
    .from(TABLES[type])
    .select("numero")
    .like("numero", `${prefixeNumero(type, annee)}%`);

  return numeroSuivant(
    type,
    annee,
    (data ?? []).map((ligne) => ligne.numero as string)
  );
}

export async function pdfDuDocument(
  supabase: ClientServeur,
  userId: string,
  type: TypeDocument,
  saisie: SaisieDocument,
  numero: string
): Promise<Uint8Array> {
  const parametres = await lireParametres(supabase, userId);

  return genererPdfDocument({
    logo: await lireLogo(supabase, userId),
    type,
    numero,
    emetteur: parametres.nom_affiche.trim(),
    coordonnees: parametres.coordonnees.trim(),
    client: {
      ...saisie.client,
      telephone: saisie.client.telephone ? formaterTelephone(saisie.client.telephone) : null,
    },
    objet: saisie.objet,
    dateEmission: formaterDate(saisie.emisLe),
    dateLimite: formaterDate(saisie.limite),
    echeancier: saisie.echeancier?.map((tranche) => ({ ...tranche, date: formaterDate(tranche.date) })) ?? null,
    lignes: saisie.lignes,
    total: saisie.total,
    mentions: parametres.mentions_facture.trim(),
  });
}

// Crée la facture, fabrique son PDF et le range dans le dossier privé de l'utilisateur.
// Le numéro est attribué automatiquement s'il n'est pas saisi : en cas de collision
// (deux créations en même temps), le suivant est essayé.
export async function creerFactureAvecPdf(
  supabase: ClientServeur,
  userId: string,
  saisie: SaisieDocument
): Promise<Facture> {
  let facture: Facture | null = null;

  for (let essai = 0; !facture && essai < 3; essai++) {
    const numero = saisie.numero ?? (await numeroAutomatique(supabase, "facture", saisie.emisLe));

    const { data, error } = await supabase
      .from("factures")
      .insert({
        client_id: saisie.client.id,
        numero,
        objet: saisie.objet,
        lignes: saisie.lignes,
        montant_ttc: saisie.total,
        emise_le: saisie.emisLe,
        echeance: saisie.limite,
        echeancier: saisie.echeancier,
      })
      .select(COLONNES_FACTURE)
      .single();

    if (!error) facture = data as Facture;
    // Doublon sur un numéro saisi à la main : c'est à l'utilisateur de le changer
    else if (error.code !== "23505" || saisie.numero) throw error;
  }

  if (!facture) throw new Error("Attribution du numéro de facture impossible.");

  const pdf = await pdfDuDocument(supabase, userId, "facture", saisie, facture.numero!);
  const chemin = `${userId}/${facture.id}-${Date.now()}.pdf`;

  const { error: erreurDepot } = await supabase.storage
    .from("factures")
    .upload(chemin, Buffer.from(pdf), { contentType: "application/pdf" });

  // Sans PDF, la facture reste utilisable : seul l'envoi se fera sans pièce jointe
  if (erreurDepot) {
    console.error("PDF de la facture non enregistré :", erreurDepot);
    return facture;
  }

  await supabase.from("factures").update({ fichier_chemin: chemin }).eq("id", facture.id);

  return facture;
}
