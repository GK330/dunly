// Documents joints aux relances : limites partagées par le navigateur et le serveur.

export const BUCKET_PIECES_JOINTES = "pieces-jointes";
export const TAILLE_MAX_PIECE = 10 * 1024 * 1024;
export const NOMBRE_MAX_PIECES = 5;
// Gmail refuse un message de plus de 25 Mo, encodage des pièces jointes compris
export const TAILLE_MAX_TOTALE = 18 * 1024 * 1024;

export type PieceJointeEnregistree = {
  id: string;
  nom: string;
  type: string;
  taille: number;
};

// Chemin d'un document déposé par le navigateur : dossier de l'utilisateur, puis de la relance
export function estCheminPieceValide(chemin: unknown, userId: string, relanceId: string): chemin is string {
  return (
    typeof chemin === "string" &&
    new RegExp(`^${userId}/${relanceId}/[0-9a-f-]{36}$`, "i").test(chemin)
  );
}

export function formaterTaille(octets: number): string {
  if (octets < 1024 * 1024) return `${Math.max(1, Math.round(octets / 1024))} Ko`;
  return `${(octets / (1024 * 1024)).toFixed(1).replace(".", ",")} Mo`;
}
