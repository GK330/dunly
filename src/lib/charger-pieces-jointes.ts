import "server-only";
import type { FactureRelancee, Relance } from "@/lib/contexte-relance";
import type { PieceJointe } from "@/lib/messagerie";
import { BUCKET_PIECES_JOINTES, TAILLE_MAX_TOTALE } from "@/lib/pieces-jointes";
import type { ClientAdmin } from "@/lib/supabase/admin";

async function telecharger(supabase: ClientAdmin, bucket: string, chemin: string): Promise<Buffer> {
  const { data, error } = await supabase.storage.from(bucket).download(chemin);

  if (error || !data) {
    throw new Error(`Pièce jointe illisible (${chemin}) : ${error?.message ?? "fichier introuvable"}`);
  }

  return Buffer.from(await data.arrayBuffer());
}

// Rassemble les documents à joindre à une relance : la facture d'origine (si elle a un PDF
// et que l'utilisateur ne l'a pas décochée), puis les documents qu'il a ajoutés.
// Lève une erreur si un document est illisible : la relance ne part pas sans ses pièces.
export async function chargerPiecesJointes(
  supabase: ClientAdmin,
  relance: Relance,
  facture: FactureRelancee
): Promise<PieceJointe[]> {
  const pieces: PieceJointe[] = [];

  if (relance.joindre_facture && facture.fichier_chemin) {
    pieces.push({
      nom: `facture-${facture.numero.replace(/[^\w.-]+/g, "_")}.pdf`,
      type: "application/pdf",
      contenu: await telecharger(supabase, "factures", facture.fichier_chemin),
    });
  }

  const { data, error } = await supabase
    .from("pieces_jointes")
    .select("nom, type, chemin")
    .eq("relance_id", relance.id)
    .order("created_at");

  if (error) throw error;

  for (const piece of data ?? []) {
    pieces.push({
      nom: piece.nom,
      type: piece.type,
      contenu: await telecharger(supabase, BUCKET_PIECES_JOINTES, piece.chemin),
    });
  }

  const total = pieces.reduce((somme, piece) => somme + piece.contenu.length, 0);
  if (total > TAILLE_MAX_TOTALE) {
    throw new Error("Les pièces jointes dépassent la taille acceptée par Gmail.");
  }

  return pieces;
}
