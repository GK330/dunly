import Link from "next/link";
import { notFound } from "next/navigation";
import BoutonAction from "@/components/BoutonAction";
import Montant from "@/components/Montant";
import { estExpire, messageWhatsAppDevis, STATUTS_DEVIS } from "@/lib/devis";
import { chargerDevis } from "@/lib/devis-serveur";
import { aujourdhuiParis, formaterDate, formaterMontant } from "@/lib/facture";
import { totalLigne } from "@/lib/lignes";
import { lireParametres, signatureRelances } from "@/lib/parametres";
import { creerClientServeur } from "@/lib/supabase/server";
import { estUuid } from "@/lib/validation";
import { lienWhatsApp } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

const nombre = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });

export default async function DetailDevis({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!estUuid(id)) notFound();

  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const charge = await chargerDevis(supabase, id);
  if (!charge || !user) notFound();

  const { devis, client } = charge;
  const aujourdhui = aujourdhuiParis();
  const parametres = await lireParametres(supabase, user.id);
  const enAttente = devis.statut === "brouillon" || devis.statut === "envoye";

  const message = messageWhatsAppDevis({
    numero: devis.numero,
    objet: devis.objet,
    montant: formaterMontant(devis.montant),
    valableJusquAu: formaterDate(devis.valable_jusqu_au),
    signature: signatureRelances(parametres),
  });

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <Link href="/devis" className="lien">
        ← Retour aux devis
      </Link>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <h1 className="titre-page">Devis {devis.numero}</h1>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUTS_DEVIS[devis.statut].classes}`}>
          {STATUTS_DEVIS[devis.statut].libelle}
        </span>
      </div>

      {estExpire(devis, aujourdhui) && (
        <p className="mt-4 alerte alerte-attente">
          La date de validité est passée depuis le {formaterDate(devis.valable_jusqu_au)}.
        </p>
      )}

      {devis.facture_id && (
        <p className="mt-4 alerte alerte-succes">
          Ce devis a été transformé en facture.{" "}
          <Link href={`/factures/${devis.facture_id}`} className="lien">
            Voir la facture
          </Link>
        </p>
      )}

      <div className="mt-6 grid items-start gap-8 md:grid-cols-[1fr_340px]">
        <section className="flex flex-col gap-4">
          <dl className="carte grid grid-cols-2 gap-3 p-5 text-sm">
            <dt className="text-stone-500">Client</dt>
            <dd>
              <Link href={`/clients/${client.id}`} className="lien">
                {client.nom}
              </Link>
            </dd>
            {devis.objet && (
              <>
                <dt className="text-stone-500">Objet</dt>
                <dd>{devis.objet}</dd>
              </>
            )}
            <dt className="text-stone-500">Émis le</dt>
            <dd>{formaterDate(devis.emis_le)}</dd>
            <dt className="text-stone-500">Valable jusqu’au</dt>
            <dd>{formaterDate(devis.valable_jusqu_au)}</dd>
            {devis.envoye_le && (
              <>
                <dt className="text-stone-500">Envoyé le</dt>
                <dd>{new Date(devis.envoye_le).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}</dd>
              </>
            )}
          </dl>

          <div className="carte overflow-x-auto p-5">
            <h2 className="font-titre text-lg font-semibold">Lignes</h2>
            <table className="mt-3 w-full sm:min-w-[480px] text-left text-sm">
              <thead className="text-xs tracking-wide text-brun uppercase">
                <tr className="border-b border-grege">
                  <th className="py-2">Désignation</th>
                  <th className="py-2 text-right">Qté</th>
                  <th className="py-2 text-right">Prix unitaire</th>
                  <th className="py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-grege/70">
                {devis.lignes.map((ligne, rang) => (
                  <tr key={rang}>
                    <td className="py-2 pr-3">{ligne.designation}</td>
                    <td className="py-2 text-right font-mono">{nombre.format(ligne.quantite)}</td>
                    <td className="py-2 text-right font-mono">{formaterMontant(ligne.prix_unitaire)}</td>
                    <td className="py-2 text-right font-mono">{formaterMontant(totalLigne(ligne))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-4 flex items-baseline justify-between border-t border-grege pt-3 font-medium">
              <span>Total</span>
              <Montant valeur={devis.montant} className="font-titre text-xl font-bold" />
            </p>
          </div>
        </section>

        <aside className="flex flex-col gap-4">
          <div className="carte flex flex-col gap-3 p-5">
            <h2 className="font-titre text-lg font-semibold">1. Envoyer au client</h2>
            <a
              href={`/api/devis/${devis.id}/pdf`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondaire"
            >
              Ouvrir le PDF
            </a>

            {client.email ? (
              <BoutonAction
                url={`/api/devis/${devis.id}/envoi`}
                libelle={devis.envoye_le ? "Renvoyer par e-mail" : "Envoyer par e-mail"}
                libelleEnCours="Envoi…"
                confirmation={`Le devis part à ${client.email}, avec son PDF en pièce jointe.`}
                variante={devis.envoye_le ? "secondaire" : "principal"}
              />
            ) : (
              <p className="text-sm text-stone-600">Pas d’adresse e-mail pour ce client.</p>
            )}

            {client.telephone && (
              <>
                <a
                  href={lienWhatsApp(client.telephone, message)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondaire"
                >
                  Envoyer par WhatsApp
                </a>
                <p className="text-sm text-stone-500">
                  WhatsApp s’ouvre avec le message déjà écrit. Joignez-y le PDF avant d’envoyer.
                </p>
              </>
            )}

            {!client.email && !client.telephone && (
              <Link href={`/clients/${client.id}`} className="lien text-sm">
                Ajouter un e-mail ou un téléphone
              </Link>
            )}

            {devis.statut === "brouillon" && (
              <BoutonAction
                url={`/api/devis/${devis.id}`}
                methode="PATCH"
                corps={{ statut: "envoye" }}
                libelle="Marquer comme envoyé"
                libelleEnCours="Enregistrement…"
                succes="Devis marqué comme envoyé."
                variante="secondaire"
              />
            )}
          </div>

          {!devis.facture_id && (
            <div className="carte flex flex-col gap-3 p-5">
              <h2 className="font-titre text-lg font-semibold">2. Réponse du client</h2>
              <BoutonAction
                url={`/api/devis/${devis.id}/facturer`}
                libelle="Accepté : créer la facture"
                libelleEnCours="Création…"
                confirmation="Une facture est créée avec les mêmes lignes, datée d’aujourd’hui et payable sous 30 jours. Vous pourrez l’envoyer ensuite."
                redirectionVers="/factures/"
              />
              {enAttente && (
                <BoutonAction
                  url={`/api/devis/${devis.id}`}
                  methode="PATCH"
                  corps={{ statut: "refuse" }}
                  libelle="Refusé par le client"
                  libelleEnCours="Enregistrement…"
                  succes="Devis marqué comme refusé."
                  variante="secondaire"
                />
              )}
              {devis.statut === "refuse" && (
                <BoutonAction
                  url={`/api/devis/${devis.id}`}
                  methode="PATCH"
                  corps={{ statut: "envoye" }}
                  libelle="Rouvrir le devis"
                  libelleEnCours="Enregistrement…"
                  succes="Devis rouvert."
                  variante="secondaire"
                />
              )}
            </div>
          )}

          <BoutonAction
            url={`/api/devis/${devis.id}`}
            methode="DELETE"
            libelle="Supprimer le devis"
            libelleEnCours="Suppression…"
            confirmation="Le devis sera supprimé définitivement. La facture qui en est née, s’il y en a une, est conservée."
            succes="Devis supprimé."
            redirection="/devis"
            variante="danger"
          />
        </aside>
      </div>
    </main>
  );
}
