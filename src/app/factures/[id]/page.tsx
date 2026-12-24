import Link from "next/link";
import { notFound } from "next/navigation";
import ActualisationTempsReel from "@/components/ActualisationTempsReel";
import BadgeAnalyse from "@/components/BadgeAnalyse";
import BadgeRelance from "@/components/BadgeRelance";
import BadgeStatut from "@/components/BadgeStatut";
import BoutonAction from "@/components/BoutonAction";
import FormulaireFacture from "@/components/FormulaireFacture";
import Montant from "@/components/Montant";
import PaiementsFacture from "@/components/PaiementsFacture";
import { LectureIAPanneau } from "@/components/LectureIA";
import type { Relance } from "@/lib/contexte-relance";
import { echeancesAffichees, etatEcheancier, lireEcheancierStocke } from "@/lib/echeancier";
import { messageWhatsAppFacture } from "@/lib/envoi-facture";
import type { Extraction } from "@/lib/extraction";
import {
  ajouterJours,
  aujourdhuiParis,
  COLONNES_FACTURE,
  formaterDate,
  formaterMontant,
  joursDeRetard,
  statutAffiche,
  type Facture,
} from "@/lib/facture";
import { lignesDepuisBase, totalLigne } from "@/lib/lignes";
import { calculerReglement, COLONNES_PAIEMENT, type Paiement } from "@/lib/paiements";
import { lireParametres, signatureRelances } from "@/lib/parametres";
import { LIBELLES_NIVEAU } from "@/lib/relances";
import { creerClientServeur } from "@/lib/supabase/server";
import { estUuid } from "@/lib/validation";
import { lienWhatsApp } from "@/lib/whatsapp";

type FactureDetaillee = Facture & {
  fichier_chemin: string | null;
  donnees_extraites: (Extraction & { validee_automatiquement?: boolean }) | null;
  relances_arretees: boolean;
  relances_en_pause_jusqu_au: string | null;
  envoyee_le: string | null;
  objet: string | null;
  lignes: unknown;
  clients: { id: string; nom: string; email: string | null; telephone: string | null } | null;
};

export default async function DetailFacture({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!estUuid(id)) notFound();

  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data } = await supabase
    .from("factures")
    .select(
      `${COLONNES_FACTURE}, fichier_chemin, donnees_extraites, relances_arretees, relances_en_pause_jusqu_au, envoyee_le, objet, lignes, clients(id, nom, email, telephone)`
    )
    .eq("id", id)
    .maybeSingle();

  const facture = data as unknown as FactureDetaillee | null;

  if (!facture) {
    notFound();
  }

  const [{ data: clients }, { data: donneesRelances }, { data: donneesPaiements }] = await Promise.all([
    supabase.from("clients").select("id, nom").order("nom"),
    supabase
      .from("relances")
      .select("id, niveau, statut, prevue_le, envoyee_le")
      .eq("facture_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("paiements")
      .select(COLONNES_PAIEMENT)
      .eq("facture_id", id)
      .order("paye_le")
      .order("created_at"),
  ]);
  const paiements = (donneesPaiements ?? []) as Paiement[];
  const reglement = calculerReglement(facture.montant_ttc, paiements);
  const lignes = lignesDepuisBase(facture.lignes);
  // Paiement en plusieurs fois : état de chaque échéance d'après les paiements reçus
  const tranches = lireEcheancierStocke(facture.echeancier);
  const etatTranches = tranches ? etatEcheancier(tranches, reglement.regle) : null;
  const trancheEnCours = etatTranches?.find((tranche) => tranche.statut === "en_cours") ?? null;

  const parametres = user ? await lireParametres(supabase, user.id) : null;

  // Rappel d'échéance : lu à part, pour que la page reste lisible avant le script 0007
  const { data: suiviRappel, error: rappelIndisponible } = await supabase
    .from("factures")
    .select("rappel_echeance_envoye_le")
    .eq("id", id)
    .maybeSingle<{ rappel_echeance_envoye_le: string | null }>();
  const rappelEnvoyeLe = suiviRappel?.rappel_echeance_envoye_le ?? null;

  // Message WhatsApp prêt à envoyer, pour un client qui a un téléphone
  const messageWhatsApp =
    facture.clients?.telephone && !facture.brouillon && parametres
      ? messageWhatsAppFacture({
          numero: facture.numero ?? "",
          montant: formaterMontant(facture.montant_ttc),
          dateFacture: formaterDate(facture.emise_le),
          echeance: formaterDate(facture.echeance),
          echeances: echeancesAffichees(facture.echeancier),
          reglement:
            reglement.regle > 0
              ? {
                  dejaRegle: formaterMontant(reglement.regle),
                  resteAPayer: formaterMontant(reglement.reste),
                }
              : null,
          signature: signatureRelances(parametres),
        })
      : null;
  const relances = (donneesRelances ?? []) as Pick<
    Relance,
    "id" | "niveau" | "statut" | "prevue_le" | "envoyee_le"
  >[];

  // URL signée valable cinq minutes : le bucket reste privé
  let lienPdf: string | null = null;
  if (facture.fichier_chemin) {
    const { data: signe } = await supabase.storage
      .from("factures")
      .createSignedUrl(facture.fichier_chemin, 300);
    lienPdf = signe?.signedUrl ?? null;
  }

  const aujourdhui = aujourdhuiParis();
  const affiche = statutAffiche(facture, aujourdhui);
  const retard = joursDeRetard(facture, aujourdhui);
  const extraction = facture.donnees_extraites;
  const relancesEnPause =
    !!facture.relances_en_pause_jusqu_au && facture.relances_en_pause_jusqu_au >= aujourdhui;
  const clientDetecte =
    facture.brouillon && !facture.client_id && extraction?.client_nom ? extraction : null;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      {user && <ActualisationTempsReel userId={user.id} tables={["factures", "relances"]} />}

      <Link href="/factures" className="lien">
        ← Retour aux factures
      </Link>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <h1 className="titre-page">Facture {facture.numero ?? "sans numéro"}</h1>
        <BadgeStatut statut={affiche} />
        {facture.etat_analyse && <BadgeAnalyse analyse={facture.etat_analyse} />}
      </div>

      {lienPdf && (
        <p className="mt-2 text-sm">
          <a href={lienPdf} target="_blank" rel="noopener noreferrer" className="lien">
            Ouvrir le PDF de la facture
          </a>
        </p>
      )}

      {facture.etat_analyse === "en_cours" && <LectureIAPanneau />}

      {facture.etat_analyse === "erreur" && (
        <p className="mt-6 alerte alerte-erreur">
          La lecture du PDF a échoué : {facture.message_erreur ?? "erreur inconnue"} Vous pouvez
          compléter la facture à la main ci-dessous.
        </p>
      )}

      {!facture.brouillon && facture.etat_analyse === "prete" && extraction?.validee_automatiquement && (
        <p className="mt-6 alerte alerte-succes">
          Facture lue et validée automatiquement par l’IA, client compris. Vérifiez les
          informations ci-dessous et corrigez-les si besoin : aucune relance ne partira sans
          votre validation.
        </p>
      )}

      {facture.brouillon && facture.etat_analyse === "prete" && extraction && (
        <div className="mt-6 alerte alerte-info">
          <p>
            Champs pré-remplis par l’IA : vérifiez-les, corrigez-les si besoin, puis validez la
            facture. Elle ne sera relancée qu’après validation.
          </p>
          {extraction.echeance_deduite && (
            <p className="mt-2">
              Aucune échéance lisible : l’échéance proposée est la date d’émission + 30 jours.
            </p>
          )}
          {extraction.champs_a_verifier.length > 0 && (
            <p className="mt-2 font-medium">
              À vérifier en priorité : {extraction.champs_a_verifier.join(", ")}.
            </p>
          )}
        </div>
      )}

      <div className="mt-6 grid gap-8 md:grid-cols-[1fr_360px]">
        <section className="flex flex-col gap-4">
          <dl className="carte grid grid-cols-2 gap-3 p-5 text-sm">
            <dt className="text-stone-500">Client</dt>
            <dd>
              {facture.clients ? (
                <Link href={`/clients/${facture.clients.id}`} className="lien">
                  {facture.clients.nom}
                </Link>
              ) : (
                "—"
              )}
            </dd>
            {facture.objet && (
              <>
                <dt className="text-stone-500">Objet</dt>
                <dd>{facture.objet}</dd>
              </>
            )}
            <dt className="text-stone-500">Montant TTC</dt>
            <dd className="font-medium">
              <Montant valeur={facture.montant_ttc} />
            </dd>
            <dt className="text-stone-500">Émise le</dt>
            <dd>{formaterDate(facture.emise_le)}</dd>
            <dt className="text-stone-500">{etatTranches ? "Échéance en cours" : "Échéance"}</dt>
            <dd>
              {formaterDate(facture.echeance)}
              {etatTranches && trancheEnCours && (
                <span className="ml-1 text-stone-500">
                  ({trancheEnCours.rang} sur {etatTranches.length})
                </span>
              )}
              {retard > 0 && <span className="ml-2 text-red-700">({retard} jours de retard)</span>}
            </dd>
            {facture.payee_le && (
              <>
                <dt className="text-stone-500">Payée le</dt>
                <dd>{new Date(facture.payee_le).toLocaleDateString("fr-FR")}</dd>
              </>
            )}
          </dl>

          {lignes.length > 0 && (
            <div className="carte overflow-x-auto p-5">
              <h2 className="font-titre text-lg font-semibold">Lignes</h2>
              <table className="mt-3 w-full sm:min-w-[440px] text-left text-sm">
                <thead className="text-xs tracking-wide text-brun uppercase">
                  <tr className="border-b border-grege">
                    <th className="py-2">Désignation</th>
                    <th className="py-2 text-right">Qté</th>
                    <th className="py-2 text-right">Prix unitaire</th>
                    <th className="py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-grege/70">
                  {lignes.map((ligne, rang) => (
                    <tr key={rang}>
                      <td className="py-2 pr-3">{ligne.designation}</td>
                      <td className="py-2 text-right font-mono">
                        {ligne.quantite.toLocaleString("fr-FR")}
                      </td>
                      <td className="py-2 text-right font-mono">{formaterMontant(ligne.prix_unitaire)}</td>
                      <td className="py-2 text-right font-mono">{formaterMontant(totalLigne(ligne))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {clientDetecte && (
            <div className="carte p-5 text-sm">
              <p>
                Client détecté dans le PDF : <strong>{clientDetecte.client_nom}</strong>
                {clientDetecte.client_email && <> ({clientDetecte.client_email})</>}. Il ne
                correspond à aucun de vos clients.
              </p>
              <div className="mt-3">
                <BoutonAction
                  url={`/api/factures/${facture.id}/client-detecte`}
                  libelle="Créer ce client"
                  succes="Client créé et rattaché à la facture."
                  libelleEnCours="Création…"
                  variante="secondaire"
                />
              </div>
            </div>
          )}

          {!facture.brouillon && (
            <div className="carte p-5">
              <h2 className="font-titre text-lg font-semibold">Envoi au client</h2>
              <p className="mt-2 text-sm text-stone-600">
                {facture.envoyee_le
                  ? `Facture envoyée le ${new Date(facture.envoyee_le).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}.`
                  : "Cette facture n’a pas encore été envoyée depuis l’application."}
              </p>
              {facture.clients?.email ? (
                <div className="mt-3">
                  <BoutonAction
                    url={`/api/factures/${facture.id}/envoi`}
                    libelle={facture.envoyee_le ? "Renvoyer la facture" : "Envoyer la facture"}
                    libelleEnCours="Envoi…"
                    confirmation={
                      facture.fichier_chemin
                        ? `La facture part à ${facture.clients.email}, avec son PDF en pièce jointe.`
                        : `Cette facture n’a pas de PDF : ${facture.clients.email} recevra seulement son récapitulatif (numéro, montant, échéance).`
                    }
                    variante={facture.envoyee_le ? "secondaire" : "principal"}
                  />
                </div>
              ) : (
                !messageWhatsApp && (
                  <p className="mt-2 alerte alerte-erreur text-sm">
                    Ce client n’a ni e-mail ni téléphone.{" "}
                    {facture.clients && (
                      <Link href={`/clients/${facture.clients.id}`} className="lien">
                        Compléter sa fiche
                      </Link>
                    )}
                  </p>
                )
              )}

              {messageWhatsApp && facture.clients?.telephone && (
                <div className="mt-3">
                  <a
                    href={lienWhatsApp(facture.clients.telephone, messageWhatsApp)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondaire"
                  >
                    Envoyer par WhatsApp
                  </a>
                  <p className="mt-2 text-sm text-stone-500">
                    WhatsApp s’ouvre avec le message déjà écrit.
                    {facture.fichier_chemin && " Joignez-y le PDF de la facture avant d’envoyer."}
                  </p>
                </div>
              )}
            </div>
          )}

          {!facture.brouillon && facture.statut === "en_attente" && !rappelIndisponible && parametres && (
            <div className="carte p-5">
              <h2 className="font-titre text-lg font-semibold">Rappel avant l’échéance</h2>
              <p className="mt-2 text-sm text-stone-600">
                {rappelEnvoyeLe
                  ? `Rappel envoyé le ${new Date(rappelEnvoyeLe).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}.`
                  : !facture.clients?.email
                    ? "Ce client n’a pas d’adresse e-mail : aucun rappel ne peut partir."
                    : !parametres.rappel_veille
                      ? "Le rappel automatique est désactivé."
                      : facture.echeance && facture.echeance >= aujourdhui
                        ? `Un rappel partira la veille de l’échéance${etatTranches ? " en cours" : ""}, le ${formaterDate(ajouterJours(facture.echeance, -1))}, quand vous ouvrirez l’application.`
                        : "L’échéance est passée : ce sont les relances qui prennent le relais."}{" "}
                {!rappelEnvoyeLe && !parametres.rappel_veille && (
                  <Link href="/parametres" className="lien">
                    L’activer dans les paramètres
                  </Link>
                )}
              </p>
              <p className="mt-1 text-sm text-stone-500">
                {parametres.rib_chemin
                  ? "Votre RIB est joint au rappel."
                  : "Aucun RIB enregistré : déposez-le dans les paramètres pour qu’il soit joint."}
              </p>
              {facture.clients?.email && (
                <div className="mt-3">
                  <BoutonAction
                    url={`/api/factures/${facture.id}/rappel`}
                    libelle={rappelEnvoyeLe ? "Renvoyer le rappel" : "Envoyer le rappel maintenant"}
                    libelleEnCours="Envoi…"
                    confirmation={`Le rappel part tout de suite à ${facture.clients.email}${
                      facture.fichier_chemin ? ", avec la facture" : ""
                    }${parametres.rib_chemin ? (facture.fichier_chemin ? " et votre RIB" : ", avec votre RIB") : ""}.`}
                    variante="secondaire"
                  />
                </div>
              )}
            </div>
          )}

          {etatTranches && (
            <div className="carte p-5">
              <h2 className="font-titre text-lg font-semibold">
                Paiement en {etatTranches.length} fois
              </h2>
              <ul className="mt-3 flex flex-col gap-2 text-sm">
                {etatTranches.map((tranche) => {
                  const enRetard = tranche.statut !== "payee" && tranche.date < aujourdhui;
                  return (
                    <li key={tranche.rang} className="flex flex-wrap items-center justify-between gap-2">
                      <span>
                        Échéance {tranche.rang} · {formaterDate(tranche.date)}
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="font-mono">{formaterMontant(tranche.montant)}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                            tranche.statut === "payee"
                              ? "bg-green-100 text-green-800"
                              : enRetard
                                ? "bg-red-100 text-red-800"
                                : tranche.statut === "en_cours"
                                  ? "bg-amber-100 text-amber-900"
                                  : "bg-stone-100 text-stone-800"
                          }`}
                        >
                          {tranche.statut === "payee"
                            ? "Payée"
                            : enRetard
                              ? "En retard"
                              : tranche.statut === "en_cours"
                                ? "En cours"
                                : "À venir"}
                        </span>
                      </span>
                      {tranche.statut !== "payee" && tranche.couvert > 0 && (
                        <span className="w-full text-stone-500">
                          {formaterMontant(tranche.couvert)} déjà réglés sur cette échéance.
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className="mt-3 text-sm text-stone-500">
                Chaque paiement enregistré couvre les échéances dans l’ordre. Le rappel et les
                relances suivent l’échéance en cours.
              </p>
            </div>
          )}

          {!facture.brouillon && (
            <PaiementsFacture
              key={`${paiements.length}-${reglement.reste}`}
              factureId={facture.id}
              paiements={paiements}
              regle={reglement.regle}
              reste={reglement.reste}
              emailClient={facture.clients?.email ?? null}
              aujourdhui={aujourdhui}
            />
          )}

          {!facture.brouillon && (
            <div className="carte p-5">
              <h2 className="font-titre text-lg font-semibold">Relances</h2>

              {facture.relances_arretees && (
                <p className="mt-2 text-sm text-red-700">Relances arrêtées pour cette facture.</p>
              )}
              {!facture.relances_arretees && relancesEnPause && (
                <p className="mt-2 text-sm text-brun">
                  Relances en pause jusqu’au {formaterDate(facture.relances_en_pause_jusqu_au)}{" "}
                  inclus.
                </p>
              )}

              {facture.statut === "en_attente" && !facture.clients?.email && !facture.clients?.telephone && (
                <p className="mt-2 alerte alerte-erreur text-sm">
                  Ce client n’a ni e-mail ni téléphone : aucune relance ne peut être préparée.{" "}
                  {facture.clients && (
                    <Link href={`/clients/${facture.clients.id}`} className="lien">
                      Compléter sa fiche
                    </Link>
                  )}
                </p>
              )}

              {relances.length === 0 ? (
                <p className="mt-2 text-sm text-stone-600">
                  Aucune relance. La première est préparée dès le 3ᵉ jour de retard, et vous êtes
                  prévenu par e-mail. Elle part par e-mail, ou par WhatsApp si le client n’a qu’un
                  téléphone.
                </p>
              ) : (
                <ul className="mt-3 flex flex-col gap-2 text-sm">
                  {relances.map((relance) => (
                    <li key={relance.id} className="flex flex-wrap items-center justify-between gap-2">
                      <Link href={`/relances/${relance.id}`} className="lien">
                        Niveau {relance.niveau} · {LIBELLES_NIVEAU[relance.niveau]}
                      </Link>
                      <span className="flex items-center gap-2 text-stone-600">
                        {relance.envoyee_le
                          ? `envoyée le ${new Date(relance.envoyee_le).toLocaleDateString("fr-FR")}`
                          : `prévue le ${formaterDate(relance.prevue_le)}`}
                        <BadgeRelance statut={relance.statut} />
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {facture.statut === "en_attente" && (
                <div className="mt-4">
                  {facture.relances_arretees || relancesEnPause ? (
                    <BoutonAction
                      url={`/api/factures/${facture.id}/relances`}
                      corps={{ action: "reprendre" }}
                      libelle="Reprendre les relances"
                      succes="Relances reprises."
                      libelleEnCours="Enregistrement…"
                      variante="secondaire"
                    />
                  ) : (
                    <BoutonAction
                      url={`/api/factures/${facture.id}/relances`}
                      corps={{ action: "arreter" }}
                      libelle="Arrêter les relances"
                      libelleEnCours="Enregistrement…"
                      confirmation="Plus aucune relance ne sera envoyée pour cette facture. Vous pourrez les reprendre plus tard."
                      succes="Relances arrêtées."
                      variante="danger"
                    />
                  )}
                </div>
              )}
            </div>
          )}
        </section>

        <aside className="flex flex-col gap-4">
          {facture.etat_analyse !== "en_cours" && (
            <>
              <h2 className="font-titre text-lg font-semibold">
                {facture.brouillon ? "Vérifier et valider" : "Modifier"}
              </h2>
              <FormulaireFacture
                key={`${facture.client_id}-${facture.etat_analyse}`}
                clients={clients ?? []}
                facture={{
                  id: facture.id,
                  brouillon: facture.brouillon,
                  client_id: facture.client_id ?? "",
                  numero: facture.numero ?? "",
                  montant_ttc:
                    facture.montant_ttc === null
                      ? ""
                      : String(facture.montant_ttc).replace(".", ","),
                  emise_le: facture.emise_le ?? "",
                  echeance: facture.echeance ?? "",
                  echeancier:
                    tranches?.map((tranche) => ({
                      date: tranche.date,
                      montant: String(tranche.montant).replace(".", ","),
                    })) ?? null,
                }}
              />
            </>
          )}
          <BoutonAction
            url={`/api/factures/${facture.id}`}
            methode="DELETE"
            libelle="Supprimer la facture"
            libelleEnCours="Suppression…"
            confirmation="La facture, son PDF et ses relances seront supprimés définitivement."
            succes="Facture supprimée."
            redirection="/factures"
            variante="danger"
          />
        </aside>
      </div>
    </main>
  );
}
