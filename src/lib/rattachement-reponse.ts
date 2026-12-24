// Rattache un e-mail reçu à une facture (ADR-0016). Aucun accès à la base : règle pure.
//
// 1. Réponse à une relance (adresse nom+relance-<id>@…) : la facture de cette relance.
// 2. Sinon, e-mail d'un client connu : la facture dont le numéro est cité dans le sujet,
//    sinon sa dernière facture non payée, sinon sa dernière facture.
// 3. Sinon (expéditeur inconnu, client sans facture) : l'e-mail est ignoré.

export type RelanceConnue = { id: string; user_id: string; facture_id: string };

export type FactureDuClient = {
  id: string;
  user_id: string;
  numero: string;
  statut: string;
  emise_le: string | null;
  created_at: string;
};

export type Rattachement = { user_id: string; facture_id: string; relance_id: string | null };

export function normaliserAdresse(adresse: string): string {
  return adresse.trim().toLowerCase();
}

function echapperRegex(texte: string): string {
  return texte.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Numéro cité comme un mot entier : « FAC-2026-01 » ne doit pas reconnaître « FAC-2026-011 »
export function citeLeNumero(sujet: string, numero: string): boolean {
  if (!numero.trim()) return false;
  return new RegExp(`(^|[^\\p{L}\\p{N}])${echapperRegex(numero.trim())}($|[^\\p{L}\\p{N}])`, "iu").test(sujet);
}

// La plus récente d'abord : date d'émission, puis date de création
function plusRecenteDabord(a: FactureDuClient, b: FactureDuClient): number {
  const emission = (b.emise_le ?? "").localeCompare(a.emise_le ?? "");
  return emission !== 0 ? emission : b.created_at.localeCompare(a.created_at);
}

export function rattacherReponse(
  sujet: string | null,
  relance: RelanceConnue | null,
  facturesDuClient: FactureDuClient[]
): Rattachement | null {
  if (relance) {
    return { user_id: relance.user_id, facture_id: relance.facture_id, relance_id: relance.id };
  }

  if (facturesDuClient.length === 0) return null;

  const triees = [...facturesDuClient].sort(plusRecenteDabord);
  const citee = sujet ? triees.find((facture) => citeLeNumero(sujet, facture.numero)) : undefined;
  const choisie = citee ?? triees.find((facture) => facture.statut !== "payee") ?? triees[0];

  return { user_id: choisie.user_id, facture_id: choisie.id, relance_id: null };
}
