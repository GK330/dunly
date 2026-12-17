import { redirect } from "next/navigation";
import BoutonAction from "@/components/BoutonAction";
import FormulaireDepense from "@/components/FormulaireDepense";
import Montant from "@/components/Montant";
import { CATEGORIES_DEPENSE, COLONNES_DEPENSE, type Depense } from "@/lib/depenses";
import { aujourdhuiParis, formaterDate } from "@/lib/facture";
import { creerClientServeur } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function Depenses() {
  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/connexion");
  }

  const { data, error } = await supabase
    .from("depenses")
    .select(COLONNES_DEPENSE)
    .order("payee_le", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(200);

  const depenses = (data ?? []) as Depense[];
  const aujourdhui = aujourdhuiParis();

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="titre-page">Dépenses</h1>
        <a href={`/api/export?annee=${aujourdhui.slice(0, 4)}`} className="btn btn-secondaire">
          Exporter {aujourdhui.slice(0, 4)} pour le comptable
        </a>
      </div>
      <p className="mt-2 text-brun">
        Ce que l’entreprise paie (prestataires, nom de domaine, matériel…) et ce que vous vous
        versez. Le tableau de bord en tient compte.
      </p>

      {error && (
        <p className="mt-6 alerte alerte-erreur">
          Impossible de charger les dépenses. Si vous venez d’installer cette page, exécutez le
          script supabase/0005_depenses.sql dans Supabase.
        </p>
      )}

      <div className="mt-8 grid items-start gap-8 md:grid-cols-[1fr_360px]">
        <section className="carte p-5">
          <h2 className="font-titre text-lg font-semibold">Historique</h2>

          {depenses.length === 0 ? (
            <p className="mt-2 text-brun">Aucune dépense enregistrée pour l’instant.</p>
          ) : (
            <ul className="mt-3 divide-y divide-grege">
              {depenses.map((depense) => (
                <li key={depense.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{depense.libelle}</span>
                    <span className="text-sm text-brun">
                      {formaterDate(depense.payee_le)} · {CATEGORIES_DEPENSE[depense.categorie]}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-3">
                    <Montant valeur={Number(depense.montant)} className="font-medium" />
                    <BoutonAction
                      url={`/api/depenses/${depense.id}`}
                      methode="DELETE"
                      libelle="Supprimer"
                      libelleEnCours="Suppression…"
                      confirmation={`« ${depense.libelle} » sera retirée de l’historique et des calculs du tableau de bord.`}
                      variante="danger"
                    />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <FormulaireDepense aujourdhui={aujourdhui} />
      </div>
    </main>
  );
}
