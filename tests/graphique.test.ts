import { describe, expect, it } from "vitest";
import { tracerCourbe } from "@/components/GraphiquesTableauDeBord";

// Ordonnées de tous les points de contrôle et d'arrivée du tracé
function ordonnees(trace: string): number[] {
  return [...trace.matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)].map((couple) => Number(couple[2]));
}

describe("courbe lissée du graphique", () => {
  it("passe par chaque point", () => {
    const trace = tracerCourbe([
      { x: 0, y: 100 },
      { x: 50, y: 40 },
      { x: 100, y: 70 },
    ]);
    expect(trace.startsWith("M 0 100")).toBe(true);
    expect(trace).toContain("50 40");
    expect(trace.endsWith("100 70")).toBe(true);
  });

  it("ne passe jamais sous zéro ni au-dessus du maximum, même après des mois vides", () => {
    // 100 = montant nul (bas du graphique), 10 = pic du dernier mois
    const points = [0, 1, 2, 3, 4].map((rang) => ({ x: rang * 20, y: 100 })).concat({ x: 100, y: 10 });
    for (const y of ordonnees(tracerCourbe(points))) {
      expect(y).toBeLessThanOrEqual(100);
      expect(y).toBeGreaterThanOrEqual(10);
    }
  });

  it("garde une ligne plate quand toutes les valeurs sont égales", () => {
    const trace = tracerCourbe([
      { x: 0, y: 50 },
      { x: 50, y: 50 },
      { x: 100, y: 50 },
    ]);
    expect(ordonnees(trace).every((y) => y === 50)).toBe(true);
  });

  it("accepte un seul point ou aucun", () => {
    expect(tracerCourbe([])).toBe("");
    expect(tracerCourbe([{ x: 10, y: 20 }])).toBe("M 10 20");
  });
});
