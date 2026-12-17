import "server-only";

// Les traitements en arrière-plan tournent dans l'application elle-même (after() de Next.js
// ou tournée quotidienne) : une erreur passagère est retentée ici, après une courte pause.
export const NOMBRE_TENTATIVES = 3;

const PAUSES_MS = [2000, 5000];

export function attendreAvantNouvelleTentative(tentative: number): Promise<void> {
  const pause = PAUSES_MS[Math.min(tentative - 1, PAUSES_MS.length - 1)];
  return new Promise((resoudre) => setTimeout(resoudre, pause));
}
