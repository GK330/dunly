import "server-only";
import { COLONNES_DEVIS, type Devis } from "@/lib/devis";
import type { ClientDocument, SaisieDocument } from "@/lib/documents";
import { lignesDepuisBase, totalLignes } from "@/lib/lignes";
import type { ClientServeur } from "@/lib/supabase/server";

export type DevisCharge = { devis: Devis; client: ClientDocument };

// Avec la session de l'utilisateur : la Row Level Security garantit que le devis est le sien
export async function chargerDevis(supabase: ClientServeur, id: string): Promise<DevisCharge | null> {
  const { data } = await supabase
    .from("devis")
    .select(`${COLONNES_DEVIS}, clients(id, nom, email, telephone)`)
    .eq("id", id)
    .maybeSingle();

  if (!data) return null;

  const { clients, ...reste } = data as unknown as Devis & { clients: ClientDocument | null };
  if (!clients) return null;

  return {
    devis: { ...reste, lignes: lignesDepuisBase(reste.lignes), montant: Number(reste.montant) },
    client: clients,
  };
}

// Le devis tel qu'il a été enregistré, sous la forme attendue par le générateur de PDF
export function saisieDepuisDevis({ devis, client }: DevisCharge): SaisieDocument {
  return {
    client,
    numero: devis.numero,
    objet: devis.objet,
    emisLe: devis.emis_le,
    limite: devis.valable_jusqu_au,
    echeancier: null,
    lignes: devis.lignes,
    total: totalLignes(devis.lignes),
  };
}
