import Link from "next/link";
import { notFound } from "next/navigation";
import BadgeStatut from "@/components/BadgeStatut";
import BoutonAction from "@/components/BoutonAction";
import FormulaireClient from "@/components/FormulaireClient";
import Montant from "@/components/Montant";
import { STATUTS_DEVIS, type Devis } from "@/lib/devis";
import {
  aujourdhuiParis,
  COLONNES_FACTURE,
  formaterDate,
  statutAffiche,
  type Client,
  type Facture,
} from "@/lib/facture";
import { bilanClient } from "@/lib/fiche-client";
import { scoreDeRisque, type StatistiquesClient } from "@/lib/relances";
import { creerClientServeur } from "@/lib/supabase/server";
import { estUuid } from "@/lib/validation";
import { formaterTelephone, lienWhatsApp } from "@/lib/whatsapp";

function Chiffre({
  titre,
  children,
  detail,
  alerte = false,
}: {
  titre: string;
  children: React.ReactNode;
  detail?: string;
  alerte?: boolean;
}) {
  return (
    <div className={`carte p-4 ${alerte ? "border-red-200" : ""}`}>
      <dt className="text-sm text-brun">{titre}</dt>
      <dd className={`mt-1 font-titre text-xl font-bold tracking-tight ${alerte ? "text-red-700" : "text-cacao"}`}>
        {children}
      </dd>
      {detail && <p className="mt-0.5 text-sm text-stone-500">{detail}</p>}
    </div>
  );
}

export default async function DetailClient({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!estUuid(id)) notFound();

  const supabase = await creerClientServeur();
  const { data: client } = await supabase
    .from("clients")
    .select("id, nom, email, telephone, created_at")
    .eq("id", id)
    .maybeSingle<Client>();

  if (!client) {
    notFound();
  }

  const [{ data }, { data: statistiques }, { data: donneesDevis }] = await Promise.all([
    supabase
      .from("factures")
      .select(COLONNES_FACTURE)
      .eq("client_id", id)
      .order("emise_le", { ascending: false }),
    // Historique calculé en SQL par la vue statistiques_clients
    supabase
      .from("statistiques_clients")
      .select("nombre_factures, nombre_retards, retard_moyen_jours")
      .eq("client_id", id)
      .maybeSingle<StatistiquesClient>(),
    supabase
      .from("devis")
      .select("id, numero, objet, montant, statut, valable_jusqu_au")
      .eq("client_id", id)
      .order("created_at", { ascending: false }),
  ]);

  const factures = (data ?? []) as Facture[];
  const devis = (donneesDevis ?? []) as Pick<
    Devis,
    "id" | "numero" | "objet" | "montant" | "statut" | "valable_jusqu_au"
  >[];

  const { data: paiements } =
    factures.length > 0
      ? await supabase
          .from("paiements")
          .select("facture_id, montant")
          .in("facture_id", factures.map((facture) => facture.id))
      : { data: [] };

  const aujourdhui = aujourdhuiParis();
  const bilan = bilanClient(factures, paiements ?? [], aujourdhui);
  const risque = statistiques ? scoreDeRisque(statistiques) : null;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <Link href="/clients" className="lien">
        ← Retour aux clients
      </Link>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="titre-page">{client.nom}</h1>
            {risque && (
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${risque.classes}`}>
                {risque.libelle}
              </span>
            )}
          </div>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {client.email && (
              <a href={`mailto:${client.email}`} className="lien">
                {client.email}
              </a>
            )}
            {client.telephone && (
              <a
                href={lienWhatsApp(client.telephone, "Bonjour,")}
                target="_blank"
                rel="noopener noreferrer"
                className="lien"
              >
                WhatsApp : {formaterTelephone(client.telephone)}
              </a>
            )}
            {!client.email && !client.telephone && (
              <span className="text-red-700">
                Ni e-mail ni téléphone : ce client ne peut pas être relancé.
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {client.email && (
            <Link href={`/clients/${client.id}/message`} className="btn btn-secondaire">
              Écrire un e-mail
            </Link>
          )}
          <Link href={`/devis/nouveau?client=${client.id}`} className="btn btn-secondaire">
            Nouveau devis
          </Link>
          <Link href={`/factures/creer?client=${client.id}`} className="btn btn-primaire">
            Créer une facture
          </Link>
        </div>
      </div>

      <dl className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Chiffre titre="Total facturé" detail={`${bilan.nombreFactures} facture(s)`}>
          <Montant valeur={bilan.totalFacture} />
        </Chiffre>
        <Chiffre titre="Déjà payé">
          <Montant valeur={bilan.totalPaye} />
        </Chiffre>
        <Chiffre
          titre="Reste dû"
          alerte={bilan.dontEnRetard > 0}
          detail={
            bilan.nombreEnRetard > 0
              ? `${bilan.nombreEnRetard} facture(s) en retard`
              : bilan.resteDu > 0
                ? "Rien en retard"
                : "Tout est réglé"
          }
        >
          <Montant valeur={bilan.resteDu} />
        </Chiffre>
        <Chiffre
          titre="Paie en moyenne en"
          detail={
            statistiques && statistiques.nombre_retards > 0
              ? `${statistiques.nombre_retards} retard(s), ${statistiques.retard_moyen_jours} j en moyenne`
              : "Depuis l’émission de la facture"
          }
        >
          {bilan.delaiMoyenPaiement === null ? "—" : `${bilan.delaiMoyenPaiement} jours`}
        </Chiffre>
      </dl>

      <div className="mt-8 grid items-start gap-8 md:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-8">
          <section>
            <h2 className="font-titre text-lg font-semibold">Factures</h2>
            {factures.length === 0 && (
              <p className="mt-2 text-stone-600">Aucune facture pour ce client.</p>
            )}
            <ul className="mt-3 flex flex-col gap-2">
              {factures.map((facture) => (
                <li key={facture.id}>
                  <Link
                    href={`/factures/${facture.id}`}
                    className="carte carte-lien flex flex-wrap items-center justify-between gap-3 p-4"
                  >
                    <span>
                      <span className="font-medium">N° {facture.numero ?? "—"}</span>{" "}
                      <span className="text-sm text-stone-500">
                        · échéance {formaterDate(facture.echeance)}
                      </span>
                    </span>
                    <span className="flex items-center gap-3">
                      <Montant valeur={facture.montant_ttc} />
                      <BadgeStatut statut={statutAffiche(facture, aujourdhui)} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          {devis.length > 0 && (
            <section>
              <h2 className="font-titre text-lg font-semibold">Devis</h2>
              <ul className="mt-3 flex flex-col gap-2">
                {devis.map((ligne) => (
                  <li key={ligne.id}>
                    <Link
                      href={`/devis/${ligne.id}`}
                      className="carte carte-lien flex flex-wrap items-center justify-between gap-3 p-4"
                    >
                      <span>
                        <span className="font-medium">N° {ligne.numero}</span>{" "}
                        <span className="text-sm text-stone-500">
                          · valable jusqu’au {formaterDate(ligne.valable_jusqu_au)}
                        </span>
                      </span>
                      <span className="flex items-center gap-3">
                        <Montant valeur={Number(ligne.montant)} />
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUTS_DEVIS[ligne.statut].classes}`}
                        >
                          {STATUTS_DEVIS[ligne.statut].libelle}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="flex flex-col gap-4">
          <h2 className="font-titre text-lg font-semibold">Coordonnées</h2>
          <FormulaireClient client={client} />
          <BoutonAction
            url={`/api/clients/${client.id}`}
            methode="DELETE"
            libelle="Supprimer ce client"
            libelleEnCours="Suppression…"
            confirmation={`Le client « ${client.nom} » sera supprimé définitivement.`}
            succes="Client supprimé."
            redirection="/clients"
            variante="danger"
          />
        </aside>
      </div>
    </main>
  );
}
