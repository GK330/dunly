import Link from "next/link";
import Montant from "@/components/Montant";
import { COLONNES_DEVIS, estExpire, STATUTS_DEVIS, type Devis } from "@/lib/devis";
import { aujourdhuiParis, formaterDate } from "@/lib/facture";
import { creerClientServeur } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type DevisAvecClient = Devis & { clients: { nom: string } | null };

export default async function ListeDevis() {
  const supabase = await creerClientServeur();
  const { data, error } = await supabase
    .from("devis")
    .select(`${COLONNES_DEVIS}, clients(nom)`)
    .order("created_at", { ascending: false });

  const devis = (data ?? []) as unknown as DevisAvecClient[];
  const aujourdhui = aujourdhuiParis();

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="titre-page">Devis</h1>
        <Link href="/devis/nouveau" className="btn btn-primaire">
          Nouveau devis
        </Link>
      </div>

      {error && (
        <p className="mt-6 alerte alerte-erreur">
          Impossible de charger les devis. Si vous venez d’installer cette page, exécutez le script
          supabase/0006_factures_devis_whatsapp.sql dans Supabase.
        </p>
      )}

      {!error && devis.length === 0 && (
        <div className="carte mt-6 max-w-xl p-6">
          <p className="font-medium">Aucun devis pour l’instant.</p>
          <p className="mt-1 text-brun">
            Préparez une proposition chiffrée, envoyez-la au client, puis transformez-la en facture
            quand il accepte.
          </p>
          <Link href="/devis/nouveau" className="btn btn-primaire mt-4">
            Créer mon premier devis
          </Link>
        </div>
      )}

      {devis.length > 0 && (
        <div className="carte mt-6 overflow-x-auto p-2">
          <table className="tableau-fiches w-full md:min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-grege text-xs tracking-wide text-brun uppercase">
                <th className="px-3 py-2.5">Numéro</th>
                <th className="px-3 py-2.5">Client</th>
                <th className="px-3 py-2.5 text-right">Montant</th>
                <th className="px-3 py-2.5">Valable jusqu’au</th>
                <th className="px-3 py-2.5">Statut</th>
              </tr>
            </thead>
            <tbody>
              {devis.map((ligne) => (
                <tr key={ligne.id} className="border-b border-grege/70 last:border-0 hover:bg-abricot/30">
                  <td data-libelle="Numéro" className="px-3 py-2.5">
                    <Link href={`/devis/${ligne.id}`} className="lien font-mono whitespace-nowrap">
                      {ligne.numero}
                    </Link>
                    {ligne.objet && <span className="block max-w-56 truncate text-stone-500">{ligne.objet}</span>}
                  </td>
                  <td data-libelle="Client" className="px-3 py-2.5">{ligne.clients?.nom ?? "—"}</td>
                  <td data-libelle="Montant" className="px-3 py-2.5 text-right">
                    <Montant valeur={Number(ligne.montant)} />
                  </td>
                  <td data-libelle="Valable jusqu’au" className="px-3 py-2.5">
                    {formaterDate(ligne.valable_jusqu_au)}
                    {estExpire(ligne, aujourdhui) && <span className="ml-2 text-red-700">expiré</span>}
                  </td>
                  <td data-libelle="Statut" className="px-3 py-2.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUTS_DEVIS[ligne.statut].classes}`}
                    >
                      {STATUTS_DEVIS[ligne.statut].libelle}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
