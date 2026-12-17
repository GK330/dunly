import Link from "next/link";
import { redirect } from "next/navigation";
import { Alarm, ChartLineUp, HourglassMedium, Receipt, ShoppingCart, Wallet } from "@phosphor-icons/react/ssr";
import FenetreMobile from "@/components/FenetreMobile";
import ActualisationTempsReel from "@/components/ActualisationTempsReel";
import { GraphiqueCategories, GraphiqueEntreesDepenses } from "@/components/GraphiquesTableauDeBord";
import Montant from "@/components/Montant";
import MontantAnime from "@/components/MontantAnime";
import {
  aujourdhuiParis,
  COLONNES_FACTURE,
  formaterDate,
  formaterMontant,
  joursDeRetard,
  statutAffiche,
  type Facture,
} from "@/lib/facture";
import type { Depense } from "@/lib/depenses";
import { formaterEuros } from "@/lib/paiements";
import { lireParametres } from "@/lib/parametres";
import { creerClientServeur } from "@/lib/supabase/server";
import { declencherRappelsEcheance } from "@/lib/taches/envoyer-rappels";
import {
  bilanAnnuel,
  calculerIndicateurs,
  depensesParCategorie,
  historiqueMensuel,
  repartitionParPaiement,
} from "@/lib/tableau-de-bord";

export const dynamic = "force-dynamic";

type FactureAvecClient = Facture & { clients: { nom: string } | null };

function Indicateur({
  titre,
  montant,
  detail,
  icone,
  alerte = false,
}: {
  titre: string;
  montant: number;
  detail: string;
  icone: React.ReactNode;
  alerte?: boolean;
}) {
  return (
    <div className={`carte p-5 ${alerte ? "border-red-200" : ""}`}>
      <div className="flex items-center gap-2 text-sm text-brun">
        <span
          className={`flex size-7 items-center justify-center rounded-full ${
            alerte ? "bg-red-50 text-red-700" : "bg-abricot text-mandarine-fonce"
          }`}
        >
          {icone}
        </span>
        {titre}
      </div>
      <MontantAnime
        montant={montant}
        className={`mt-3 block font-titre text-3xl font-bold tracking-tight ${
          alerte ? "text-red-700" : "text-cacao"
        }`}
      />
      <p className="text-sm text-stone-500">{formaterEuros(montant)}</p>
      <p className="mt-1 text-sm text-brun">{detail}</p>
    </div>
  );
}

export default async function TableauDeBord() {
  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/connexion");
  }

  const [{ data, error }, { data: paiements }, { data: donneesDepenses }, parametres] = await Promise.all([
    supabase.from("factures").select(`${COLONNES_FACTURE}, clients(nom)`),
    supabase.from("paiements").select("facture_id, montant, paye_le"),
    supabase.from("depenses").select("categorie, montant, payee_le"),
    lireParametres(supabase, user.id),
  ]);

  // Rappels d'échéance du jour : envoyés après l'affichage de la page, si le réglage est activé
  if (parametres.rappel_veille) declencherRappelsEcheance(user.id);

  const factures = (data ?? []) as unknown as FactureAvecClient[];
  const depenses = (donneesDepenses ?? []) as Pick<Depense, "categorie" | "montant" | "payee_le">[];
  const aujourdhui = aujourdhuiParis();
  const indicateurs = calculerIndicateurs(
    factures,
    paiements ?? [],
    depenses,
    parametres.taux_cotisations,
    aujourdhui
  );
  const parts = repartitionParPaiement(paiements ?? [], parametres.taux_cotisations, aujourdhui);
  const factureParId = new Map(factures.map((f) => [f.id, f]));
  const regleParFacture = new Map<string, number>();
  for (const paiement of paiements ?? []) {
    regleParFacture.set(
      paiement.facture_id,
      (regleParFacture.get(paiement.facture_id) ?? 0) + Number(paiement.montant)
    );
  }
  const resteDu = (f: Facture) => Math.max(0, Number(f.montant_ttc) - (regleParFacture.get(f.id) ?? 0));
  const historique = historiqueMensuel(paiements ?? [], depenses, aujourdhui);
  const annee = bilanAnnuel(paiements ?? [], depenses, aujourdhui);
  const categories = depensesParCategorie(depenses, aujourdhui);
  const pourcentage = (parametres.taux_cotisations * 100).toLocaleString("fr-FR");

  const jourMidi = new Date(`${aujourdhui}T12:00:00Z`);
  const dateLongue = jourMidi.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Europe/Paris",
  });
  const mois = jourMidi.toLocaleDateString("fr-FR", { month: "long", timeZone: "Europe/Paris" });

  const enRetard = factures
    .filter((f) => statutAffiche(f, aujourdhui) === "en_retard" && resteDu(f) > 0)
    .map((f) => ({ ...f, retard: joursDeRetard(f, aujourdhui), reste: resteDu(f) }))
    .sort((a, b) => b.retard - a.retard)
    .slice(0, 5);

  const aVerifier = factures.filter((f) => f.brouillon && f.etat_analyse !== "en_cours").length;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <ActualisationTempsReel userId={user.id} tables={["factures"]} />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-brun first-letter:uppercase">{dateLongue}</p>
          <h1 className="titre-page mt-1">
            Bonjour{parametres.nom_affiche ? ` ${parametres.nom_affiche}` : ""}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/depenses" className="btn btn-secondaire">
            Ajouter une dépense
          </Link>
          <Link href="/factures/creer" className="btn btn-primaire">
            Créer une facture
          </Link>
        </div>
      </div>

      {error && <p className="mt-6 alerte alerte-erreur">Impossible de charger vos factures.</p>}

      {aVerifier > 0 && (
        <p className="mt-6 alerte alerte-info">
          {aVerifier} facture(s) lue(s) par l’IA à vérifier.{" "}
          <Link href="/factures?filtre=brouillon" className="lien">
            Les vérifier
          </Link>
        </p>
      )}

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,400px)_1fr]">
        {/* Ticket du mois : ce que l'indépendant peut se verser, calculé ligne par ligne */}
        <section className="ticket-ombre" aria-label="Ticket du mois">
          <div className="ticket rounded-t-2xl border border-grege bg-white p-5 pb-9 md:p-6 md:pb-10">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold tracking-[0.18em] text-brun uppercase">
                Ticket de {mois}
              </p>
              <Receipt weight="duotone" className="size-6 text-mandarine" aria-hidden />
            </div>

            <p className="mt-5 text-sm text-brun">
              {indicateurs.dejaVerse > 0 ? "Il te reste à te verser" : "Tu peux te verser"}
            </p>
            <MontantAnime
              montant={indicateurs.resteATeVerser}
              className="mt-1 block font-titre text-4xl font-bold tracking-tight text-cacao sm:text-5xl"
            />

            <p className="mt-1 text-sm text-stone-500">
              soit {formaterEuros(indicateurs.resteATeVerser)}
            </p>

            <FenetreMobile titre={`Ticket de ${mois}`} bouton="Voir le détail du calcul">
              {parts.length > 0 && (
                <div className="mt-6 border-t border-dashed border-grege pt-4 font-mono text-sm text-brun">
                  <p className="font-sans text-xs font-semibold tracking-[0.18em] uppercase">
                    Paiement par paiement
                  </p>
                  <ul className="mt-3 space-y-4">
                    {parts.map((part, index) => {
                      const facture = factureParId.get(part.facture_id);

                      return (
                        <li key={index}>
                          <div className="flex justify-between gap-4 font-semibold text-cacao">
                            <span className="min-w-0">
                              <span className="block truncate">{facture?.clients?.nom ?? "Client"}</span>
                              <span className="block text-xs font-normal text-brun">
                                {facture ? `n° ${facture.numero} · ` : ""}
                                {formaterDate(part.paye_le)}
                              </span>
                            </span>
                            <span className="shrink-0 text-right">
                              {formaterMontant(part.montant)}
                              <EnEuros valeur={part.montant} />
                            </span>
                          </div>
                          <dl className="mt-1 space-y-1 border-l-2 border-grege pl-3">
                            <div className="flex justify-between gap-4">
                              <dt>Entreprise {pourcentage} %</dt>
                              <dd className="text-right text-cacao">
                                {formaterMontant(part.pourEntreprise)}
                                <EnEuros valeur={part.pourEntreprise} />
                              </dd>
                            </div>
                            <div className="flex justify-between gap-4">
                              <dt>Pour toi</dt>
                              <dd className="text-right text-cacao">
                                {formaterMontant(part.pourToi)}
                                <EnEuros valeur={part.pourToi} />
                              </dd>
                            </div>
                          </dl>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              <dl className="mt-6 space-y-2 border-t border-dashed border-grege pt-4 font-mono text-sm text-brun">
                <div className="flex justify-between gap-4">
                  <dt>
                    Encaissé ({indicateurs.nombrePaiementsCeMois} paiement
                    {indicateurs.nombrePaiementsCeMois > 1 ? "s" : ""})
                  </dt>
                  <dd className="text-right text-cacao">{formaterMontant(indicateurs.encaisseCeMois)}<EnEuros valeur={indicateurs.encaisseCeMois} /></dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt>
                    Dépenses ({indicateurs.nombreDepensesCeMois})
                  </dt>
                  <dd className="text-right text-cacao">− {formaterMontant(indicateurs.depensesCeMois)}<EnEuros valeur={indicateurs.depensesCeMois} /></dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt>Mis de côté pour l’entreprise {pourcentage} %</dt>
                  <dd className="text-right text-cacao">− {formaterMontant(indicateurs.aMettreDeCote)}<EnEuros valeur={indicateurs.aMettreDeCote} /></dd>
                </div>
                <div className="flex justify-between gap-4 border-t border-dashed border-grege pt-2 font-semibold text-cacao">
                  <dt>À te verser</dt>
                  <dd className="text-right">{formaterMontant(indicateurs.tuPeuxTeVerser)}<EnEuros valeur={indicateurs.tuPeuxTeVerser} /></dd>
                </div>
                {indicateurs.dejaVerse > 0 && (
                  <>
                    <div className="flex justify-between gap-4">
                      <dt>Déjà versé</dt>
                      <dd className="text-right text-cacao">− {formaterMontant(indicateurs.dejaVerse)}<EnEuros valeur={indicateurs.dejaVerse} /></dd>
                    </div>
                    <div className="flex justify-between gap-4 border-t border-dashed border-grege pt-2 font-semibold text-cacao">
                      <dt>Reste à te verser</dt>
                      <dd className="text-right">{formaterMontant(indicateurs.resteATeVerser)}<EnEuros valeur={indicateurs.resteATeVerser} /></dd>
                    </div>
                  </>
                )}
              </dl>

              <p className="mt-5 text-xs text-brun">
                Calculé sur les paiements reçus et les dépenses de ce mois-ci, sans IA. La part de
                l’entreprise est prise sur chaque paiement ; les dépenses sont retirées du total.{" "}
                <Link href="/parametres" className="lien">
                  Modifier le taux
                </Link>
              </p>
            </FenetreMobile>
          </div>
        </section>

        <div className="grid gap-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Indicateur
              titre="En attente"
              montant={indicateurs.enAttente}
              detail={`${indicateurs.nombreEnAttente} facture(s) avant échéance`}
              icone={<HourglassMedium weight="duotone" className="size-4" aria-hidden />}
            />
            <Indicateur
              titre="En retard"
              montant={indicateurs.enRetard}
              detail={`${indicateurs.nombreEnRetard} facture(s) à relancer`}
              icone={<Alarm weight="duotone" className="size-4" aria-hidden />}
              alerte={indicateurs.nombreEnRetard > 0}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Indicateur
              titre={`Chiffre d’affaires ${aujourdhui.slice(0, 4)}`}
              montant={annee.chiffreAffaires}
              detail="Encaissé depuis janvier"
              icone={<ChartLineUp weight="duotone" className="size-4" aria-hidden />}
            />
            <Indicateur
              titre={`Dépenses ${aujourdhui.slice(0, 4)}`}
              montant={annee.depenses}
              detail={`Résultat : ${formaterMontant(annee.resultat)}`}
              icone={<ShoppingCart weight="duotone" className="size-4" aria-hidden />}
            />
            <Indicateur
              titre={`Versé ${aujourdhui.slice(0, 4)}`}
              montant={annee.verse}
              detail="Ce que tu t’es versé"
              icone={<Wallet weight="duotone" className="size-4" aria-hidden />}
            />
          </div>

          <section className="carte p-5">
            <h2 className="font-titre text-lg font-semibold">Les plus en retard</h2>
            {enRetard.length === 0 ? (
              <p className="mt-2 text-brun">Aucune facture en retard.</p>
            ) : (
              <ul className="mt-3 divide-y divide-grege">
                {enRetard.map((facture) => (
                  <li key={facture.id}>
                    <Link
                      href={`/factures/${facture.id}`}
                      className="flex flex-col gap-1 rounded-lg px-2 py-3 transition hover:bg-abricot/40 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                    >
                      <span className="min-w-0">
                        <span className="block font-medium sm:truncate">
                          {facture.clients?.nom ?? "—"}
                        </span>
                        <span className="font-mono text-xs text-brun">n° {facture.numero}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-3">
                        <Montant valeur={facture.reste} className="font-medium" />
                        <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">
                          {facture.retard} j
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <p className="mt-6 flex flex-wrap items-center justify-end gap-x-4 gap-y-1 text-sm text-brun">
        Pour votre comptable :
        <a href={`/api/export?annee=${aujourdhui.slice(0, 4)}`} className="lien">
          Exporter {aujourdhui.slice(0, 4)} (Excel)
        </a>
        <a href={`/api/export?annee=${Number(aujourdhui.slice(0, 4)) - 1}`} className="lien">
          Exporter {Number(aujourdhui.slice(0, 4)) - 1}
        </a>
      </p>

      {/* Graphiques sur toute la largeur : plus lisibles que dans une colonne */}
      <div className="mt-3 grid items-start gap-6 lg:grid-cols-[2fr_1fr]">
        <GraphiqueEntreesDepenses historique={historique} />
        <GraphiqueCategories totaux={categories} annee={aujourdhui.slice(0, 4)} />
      </div>
    </main>
  );
}

// Équivalent en euros d'une ligne du ticket, sous le montant en francs CFA
function EnEuros({ valeur }: { valeur: number }) {
  return <span className="block text-xs font-normal text-stone-500">{formaterEuros(valeur)}</span>;
}
