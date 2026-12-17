import { CATEGORIES_DEPENSE } from "@/lib/depenses";
import { formaterMontant } from "@/lib/facture";
import { formaterEuros } from "@/lib/paiements";
import type { MoisHistorique, TotalCategorie } from "@/lib/tableau-de-bord";

// Graphiques du tableau de bord, dessinés en HTML, CSS et SVG, sans bibliothèque.
// Deux séries seulement, aux couleurs vérifiées pour rester distinctes en cas de daltonisme.
const COULEUR_ENCAISSE = "#f0611d";
const COULEUR_DEPENSES = "#2f6fb5";

const HAUTEUR_TRACE = 260;

function nomDuMois(mois: string, format: "short" | "long"): string {
  return new Date(`${mois}-15T12:00:00Z`).toLocaleDateString("fr-FR", {
    month: format,
    ...(format === "long" ? { year: "numeric" } : {}),
    timeZone: "UTC",
  });
}

// Montant court pour l'axe : 1,5 M, 250 k, 800
function montantCourt(valeur: number): string {
  if (valeur >= 1_000_000) return `${(valeur / 1_000_000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} M`;
  if (valeur >= 1_000) return `${(valeur / 1_000).toLocaleString("fr-FR", { maximumFractionDigits: 0 })} k`;
  return String(Math.round(valeur));
}

// Plus petite graduation « ronde » (1, 2 ou 5 × 10ⁿ) au-dessus de la valeur maximale
function plafondRond(maximum: number): number {
  if (maximum <= 0) return 1;
  const puissance = 10 ** Math.floor(Math.log10(maximum));
  for (const facteur of [1, 2, 5, 10]) {
    if (facteur * puissance >= maximum) return facteur * puissance;
  }
  return 10 * puissance;
}

function Pastille({ couleur }: { couleur: string }) {
  return <span className="inline-block size-2.5 rounded-sm" style={{ background: couleur }} aria-hidden />;
}

type Serie = { nom: string; couleur: string; valeurs: number[] };

// Position horizontale d'un mois, en pourcentage : au centre de sa colonne
const abscisse = (rang: number, nombre: number) => ((rang + 0.5) / nombre) * 100;

type Point = { x: number; y: number };

// Courbe lissée qui passe par chaque point sans jamais le dépasser : un mois à zéro reste à zéro
export function tracerCourbe(points: Point[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  const pentes = points.slice(1).map((point, rang) => (point.y - points[rang].y) / (point.x - points[rang].x));
  const tangentes = points.map((_, rang) => {
    if (rang === 0) return pentes[0];
    if (rang === points.length - 1) return pentes[rang - 1];
    // Sommet ou creux : tangente horizontale, pour ne pas dépasser la valeur réelle
    return pentes[rang - 1] * pentes[rang] <= 0 ? 0 : (pentes[rang - 1] + pentes[rang]) / 2;
  });

  pentes.forEach((pente, rang) => {
    if (pente === 0) {
      tangentes[rang] = 0;
      tangentes[rang + 1] = 0;
      return;
    }
    const avant = tangentes[rang] / pente;
    const apres = tangentes[rang + 1] / pente;
    const norme = Math.hypot(avant, apres);
    if (norme > 3) {
      tangentes[rang] = (3 * avant * pente) / norme;
      tangentes[rang + 1] = (3 * apres * pente) / norme;
    }
  });

  const arrondi = (valeur: number) => Math.round(valeur * 100) / 100;
  let trace = `M ${arrondi(points[0].x)} ${arrondi(points[0].y)}`;
  for (let rang = 0; rang < points.length - 1; rang++) {
    const depart = points[rang];
    const arrivee = points[rang + 1];
    const tiers = (arrivee.x - depart.x) / 3;
    trace += ` C ${arrondi(depart.x + tiers)} ${arrondi(depart.y + tangentes[rang] * tiers)}, ${arrondi(arrivee.x - tiers)} ${arrondi(arrivee.y - tangentes[rang + 1] * tiers)}, ${arrondi(arrivee.x)} ${arrondi(arrivee.y)}`;
  }
  return trace;
}

function Courbe({ serie, plafond }: { serie: Serie; plafond: number }) {
  const nombre = serie.valeurs.length;
  const trace = tracerCourbe(
    serie.valeurs.map((valeur, rang) => ({ x: abscisse(rang, nombre), y: 100 - (valeur / plafond) * 100 }))
  );

  return (
    <>
      {/* Voile léger sous la courbe, pour la rattacher à l'axe */}
      <path
        d={`${trace} L ${abscisse(nombre - 1, nombre)} 100 L ${abscisse(0, nombre)} 100 Z`}
        fill={serie.couleur}
        opacity={0.08}
      />
      <path
        d={trace}
        fill="none"
        stroke={serie.couleur}
        strokeWidth={2.5}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </>
  );
}

export function GraphiqueEntreesDepenses({ historique }: { historique: MoisHistorique[] }) {
  const series: Serie[] = [
    { nom: "Revenus encaissés", couleur: COULEUR_ENCAISSE, valeurs: historique.map((m) => m.encaisse) },
    { nom: "Dépenses de l’entreprise", couleur: COULEUR_DEPENSES, valeurs: historique.map((m) => m.depenses) },
  ];
  const plafond = plafondRond(Math.max(...series.flatMap((serie) => serie.valeurs)));
  const graduations = [1, 0.75, 0.5, 0.25, 0];
  const vide = series.every((serie) => serie.valeurs.every((valeur) => valeur === 0));
  const nombre = historique.length;

  return (
    <section className="carte p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-titre text-xl font-semibold">Revenus et dépenses</h2>
        <p className="text-sm text-brun">6 derniers mois, en FCFA</p>
      </div>

      {/* Légende, avec le total de la période pour chaque courbe */}
      <ul className="mt-4 flex flex-wrap gap-x-8 gap-y-3">
        {series.map((serie) => {
          const total = serie.valeurs.reduce((somme, valeur) => somme + valeur, 0);

          return (
            <li key={serie.nom}>
              <p className="flex items-center gap-2 text-sm text-brun">
                <Pastille couleur={serie.couleur} /> {serie.nom}
              </p>
              <p className="font-titre text-2xl font-bold tracking-tight text-cacao">{formaterMontant(total)}</p>
              <p className="text-sm text-stone-500">{formaterEuros(total)}</p>
            </li>
          );
        })}
      </ul>

      {vide ? (
        <p className="mt-4 text-brun">Aucun revenu ni dépense sur la période.</p>
      ) : (
        <div
          className="mt-6 flex gap-3"
          role="img"
          aria-label="Revenus et dépenses par mois : le détail est dans le tableau ci-dessous"
        >
          {/* Axe des montants */}
          <div
            className="relative w-12 shrink-0 text-right font-mono text-sm text-brun"
            style={{ height: HAUTEUR_TRACE }}
          >
            {graduations.map((part) => (
              <span
                key={part}
                className="absolute right-0 -translate-y-1/2"
                style={{ top: (1 - part) * HAUTEUR_TRACE }}
              >
                {montantCourt(plafond * part)}
              </span>
            ))}
          </div>

          <div className="min-w-0 flex-1">
            <div className="relative" style={{ height: HAUTEUR_TRACE }}>
              {graduations.map((part) => (
                <span
                  key={part}
                  className="absolute inset-x-0 border-t border-grege"
                  style={{ top: (1 - part) * HAUTEUR_TRACE }}
                />
              ))}

              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 size-full overflow-visible"
                aria-hidden
              >
                {series.map((serie) => (
                  <Courbe key={serie.nom} serie={serie} plafond={plafond} />
                ))}
              </svg>

              {/* Points de chaque mois, cerclés de blanc pour rester lisibles quand les courbes se croisent */}
              {series.map((serie) =>
                serie.valeurs.map((valeur, rang) => (
                  <span
                    key={`${serie.nom}-${rang}`}
                    className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white"
                    style={{
                      left: `${abscisse(rang, nombre)}%`,
                      top: (1 - valeur / plafond) * HAUTEUR_TRACE,
                      background: serie.couleur,
                    }}
                  />
                ))
              )}

              {/* Une zone par mois : le détail s'affiche au survol ou au clavier */}
              <div className="absolute inset-0 flex">
                {historique.map((mois, rang) => (
                  <div key={mois.mois} tabIndex={0} className="group relative flex-1 outline-none">
                    <span className="absolute inset-y-0 left-1/2 hidden border-l border-brun/40 group-hover:block group-focus-visible:block" />
                    <div
                      className={`pointer-events-none absolute top-2 z-10 hidden w-max rounded-xl border border-grege bg-white px-4 py-3 text-left text-sm text-cacao shadow-lg group-hover:block group-focus-visible:block ${
                        rang < nombre / 2 ? "left-1/2 ml-3" : "right-1/2 mr-3"
                      }`}
                    >
                      <p className="font-semibold first-letter:uppercase">{nomDuMois(mois.mois, "long")}</p>
                      <p className="mt-2 flex items-center gap-2">
                        <Pastille couleur={COULEUR_ENCAISSE} /> Revenus : {formaterMontant(mois.encaisse)}
                      </p>
                      <p className="mt-1 flex items-center gap-2">
                        <Pastille couleur={COULEUR_DEPENSES} /> Dépenses : {formaterMontant(mois.depenses)}
                      </p>
                      <p className="mt-2 border-t border-grege pt-2 font-medium">
                        Reste : {formaterMontant(mois.encaisse - mois.depenses)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-3 flex text-center text-sm text-brun">
              {historique.map((mois) => (
                <span key={mois.mois} className="flex-1 first-letter:uppercase">
                  {nomDuMois(mois.mois, "short")}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      <details className="mt-5 text-sm">
        <summary className="lien cursor-pointer">Voir les chiffres mois par mois</summary>
        <table className="mt-3 w-full text-left">
          <thead className="text-brun">
            <tr>
              <th className="py-1.5 font-medium">Mois</th>
              <th className="py-1.5 text-right font-medium">Revenus</th>
              <th className="py-1.5 text-right font-medium">Dépenses</th>
              <th className="py-1.5 text-right font-medium">Reste</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-grege font-mono">
            {historique.map((mois) => (
              <tr key={mois.mois}>
                <td className="py-1.5 font-sans first-letter:uppercase">{nomDuMois(mois.mois, "long")}</td>
                <td className="py-1.5 text-right">{formaterMontant(mois.encaisse)}</td>
                <td className="py-1.5 text-right">{formaterMontant(mois.depenses)}</td>
                <td className="py-1.5 text-right">{formaterMontant(mois.encaisse - mois.depenses)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

export function GraphiqueCategories({ totaux, annee }: { totaux: TotalCategorie[]; annee: string }) {
  const maximum = Math.max(...totaux.map((t) => t.montant), 1);
  const total = totaux.reduce((somme, t) => somme + t.montant, 0);

  return (
    <section className="carte p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-titre text-lg font-semibold">Où part l’argent</h2>
        <p className="text-sm text-brun">Dépenses de {annee} par catégorie</p>
      </div>

      {totaux.length === 0 ? (
        <p className="mt-3 text-brun">Aucune dépense enregistrée cette année.</p>
      ) : (
        <ul className="mt-4 flex flex-col gap-3 text-sm">
          {totaux.map((ligne) => (
            <li key={ligne.categorie} title={`${formaterMontant(ligne.montant)} · ${formaterEuros(ligne.montant)}`}>
              <div className="flex items-baseline justify-between gap-3">
                <span>{CATEGORIES_DEPENSE[ligne.categorie]}</span>
                <span className="shrink-0 font-mono text-cacao">
                  {formaterMontant(ligne.montant)}
                  <span className="ml-2 text-brun">{Math.round((ligne.montant / total) * 100)} %</span>
                </span>
              </div>
              <div className="mt-1 h-3">
                <span
                  className="block h-full rounded-r"
                  style={{
                    width: `${Math.max(1, (ligne.montant / maximum) * 100)}%`,
                    background: COULEUR_DEPENSES,
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
