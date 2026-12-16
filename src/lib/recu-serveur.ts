import "server-only";
import { formaterDate, formaterMontant } from "@/lib/facture";
import { calculerReglement, COLONNES_PAIEMENT, type Paiement } from "@/lib/paiements";
import { lireParametres, signatureRelances } from "@/lib/parametres";
import { prefixeRecu, type DonneesRecu } from "@/lib/recu";
import type { ClientServeur } from "@/lib/supabase/server";

// Chargement d'un paiement et des données de son reçu, pour l'aperçu, l'envoi du reçu
// et les messages qui le joignent.

export type FactureDuPaiement = {
  id: string;
  user_id: string;
  client_id: string;
  numero: string;
  montant_ttc: number;
  emise_le: string;
  clients: { nom: string; email: string | null } | null;
};

export type PaiementCharge = { paiement: Paiement; facture: FactureDuPaiement; precedents: Paiement[] };

// Avec la session de l'utilisateur : la Row Level Security garantit que le paiement est le sien
export async function chargerPaiement(supabase: ClientServeur, id: string): Promise<PaiementCharge | null> {
  const { data: paiement } = await supabase
    .from("paiements")
    .select(COLONNES_PAIEMENT)
    .eq("id", id)
    .maybeSingle<Paiement>();

  if (!paiement) return null;

  const { data: facture } = await supabase
    .from("factures")
    .select("id, user_id, client_id, numero, montant_ttc, emise_le, clients(nom, email)")
    .eq("id", paiement.facture_id)
    .maybeSingle();

  if (!facture) return null;

  // Le reçu décrit la situation de la facture au moment de ce paiement, celui-ci compris
  const { data: tous } = await supabase
    .from("paiements")
    .select(COLONNES_PAIEMENT)
    .eq("facture_id", paiement.facture_id)
    .order("paye_le")
    .order("created_at");

  const rang = (tous ?? []).findIndex((p) => p.id === paiement.id);
  const precedents = ((tous ?? []) as Paiement[]).slice(0, Math.max(0, rang));

  return { paiement, facture: facture as unknown as FactureDuPaiement, precedents };
}

// Dernier numéro de reçu attribué dans l'année du paiement
export async function dernierNumeroRecu(supabase: ClientServeur, annee: number): Promise<string | null> {
  const { data } = await supabase
    .from("paiements")
    .select("recu_numero")
    .like("recu_numero", `${prefixeRecu(annee)}%`)
    .order("recu_numero", { ascending: false })
    .limit(1);

  return data?.[0]?.recu_numero ?? null;
}

export async function donneesDuRecu(
  supabase: ClientServeur,
  { paiement, facture, precedents }: PaiementCharge,
  numeroRecu: string
): Promise<DonneesRecu> {
  const parametres = await lireParametres(supabase, facture.user_id);
  const reglement = calculerReglement(facture.montant_ttc, [...precedents, paiement]);

  return {
    numeroRecu,
    emetteur: parametres.nom_affiche.trim(),
    coordonnees: parametres.coordonnees.trim(),
    client: facture.clients?.nom ?? "",
    clientEmail: facture.clients?.email ?? null,
    numeroFacture: facture.numero,
    dateFacture: formaterDate(facture.emise_le),
    montant: formaterMontant(Number(paiement.montant)),
    mode: paiement.mode_paiement,
    datePaiement: formaterDate(paiement.paye_le),
    montantFacture: formaterMontant(Number(facture.montant_ttc)),
    totalRegle: formaterMontant(reglement.regle),
    resteAPayer: formaterMontant(reglement.reste),
    paiementUnique: precedents.length === 0 && reglement.soldee,
    soldee: reglement.soldee,
    signature: signatureRelances(parametres),
  };
}

export const anneeDuPaiement = (paiement: Paiement) => Number(paiement.paye_le.slice(0, 4));
