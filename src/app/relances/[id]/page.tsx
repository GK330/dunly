import Link from "next/link";
import { notFound } from "next/navigation";
import ActualisationTempsReel from "@/components/ActualisationTempsReel";
import BadgeRelance from "@/components/BadgeRelance";
import BoutonAction from "@/components/BoutonAction";
import EditeurRelance from "@/components/EditeurRelance";
import PiecesJointesRelance from "@/components/PiecesJointesRelance";
import {
  chargerContexteRelance,
  composerRelance,
  montantEchu,
  reglementAffiche,
  valeursDepuisBase,
} from "@/lib/contexte-relance";
import { formaterDate } from "@/lib/facture";
import type { PieceJointeEnregistree } from "@/lib/pieces-jointes";
import { signatureRelances } from "@/lib/parametres";
import { LIBELLES_NIVEAU } from "@/lib/relances";
import { creerClientServeur } from "@/lib/supabase/server";
import { estUuid } from "@/lib/validation";
import { formaterTelephone, lienWhatsApp } from "@/lib/whatsapp";

const ORIGINES = {
  ia: "Rédigée par l’IA, puis vérifiée par l’application",
  modele: "Modèle de texte fixe",
  utilisateur: "Modifiée par vous",
};

export default async function DetailRelance({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!estUuid(id)) notFound();

  // Client serveur : la Row Level Security garantit que la relance appartient à l'utilisateur
  const supabase = await creerClientServeur();
  const contexte = await chargerContexteRelance(supabase, id);

  if (!contexte) {
    notFound();
  }

  const { relance, facture, parametres } = contexte;
  const modifiable = relance.statut === "brouillon" || relance.statut === "validee";
  const apercu = relance.contenu ? composerRelance(contexte) : null;

  const { data: donneesPieces } = await supabase
    .from("pieces_jointes")
    .select("id, nom, type, taille")
    .eq("relance_id", relance.id)
    .order("created_at");
  const pieces = (donneesPieces ?? []) as PieceJointeEnregistree[];

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <ActualisationTempsReel userId={relance.user_id} tables={["relances"]} />

      <Link href="/relances" className="lien">
        ← Retour aux relances
      </Link>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <h1 className="titre-page">
          Relance {relance.niveau} · facture n° {facture.numero}
        </h1>
        <BadgeRelance statut={relance.statut} />
      </div>

      <p className="mt-2 text-stone-600">
        {LIBELLES_NIVEAU[relance.niveau]} pour {facture.clients?.nom ?? "le client"}
        {facture.clients?.email && <> ({facture.clients.email})</>}, prévue le{" "}
        {formaterDate(relance.prevue_le)}.{" "}
        <Link href={`/factures/${facture.id}`} className="underline">
          Voir la facture
        </Link>
      </p>

      {relance.statut === "brouillon" && relance.contenu && (
        <p className="mt-4 alerte alerte-attente">
          {parametres.validation_relances
            ? "Cette relance ne partira que si vous la validez."
            : "Sans action de votre part, cette relance partira automatiquement le jour prévu."}
        </p>
      )}

      {relance.message_generation && (
        <p className="mt-4 alerte border-grege bg-white text-brun">
          {relance.message_generation}
        </p>
      )}

      {!relance.contenu ? (
        <p className="mt-6 alerte alerte-attente">
          Rédaction en cours : cette page se met à jour toute seule.
        </p>
      ) : modifiable ? (
        <EditeurRelance
          key={relance.contenu}
          relanceId={relance.id}
          contenu={relance.contenu}
          niveau={relance.niveau}
          valeurs={valeursDepuisBase(facture)}
          reglement={reglementAffiche(contexte.reglement, montantEchu(facture, contexte.reglement))}
          signature={signatureRelances(parametres)}
          origine={relance.origine_contenu ? ORIGINES[relance.origine_contenu] : null}
          actions={
            <div className="flex flex-wrap gap-2">
              {facture.clients?.email && (
                <BoutonAction
                  url={`/api/relances/${relance.id}/envoyer`}
                  libelle="Envoyer par e-mail maintenant"
                  libelleEnCours="Envoi…"
                  confirmation={`La relance part tout de suite à ${facture.clients.nom} (${facture.clients.email}).`}
                />
              )}
              {relance.statut === "brouillon" ? (
                <BoutonAction
                  url={`/api/relances/${relance.id}/statut`}
                  corps={{ statut: "validee" }}
                  libelle={`Valider pour le ${formaterDate(relance.prevue_le)}`}
                  succes="Relance validée."
                  libelleEnCours="Validation…"
                  variante="secondaire"
                />
              ) : (
                <BoutonAction
                  url={`/api/relances/${relance.id}/statut`}
                  corps={{ statut: "brouillon" }}
                  libelle="Retirer la validation"
                  succes="Validation retirée."
                  libelleEnCours="Enregistrement…"
                  variante="secondaire"
                />
              )}
              <BoutonAction
                url={`/api/relances/${relance.id}/statut`}
                corps={{ statut: "annulee" }}
                libelle="Annuler cette relance"
                libelleEnCours="Annulation…"
                confirmation="Cette relance ne sera pas envoyée."
                succes="Relance annulée."
                variante="danger"
              />
            </div>
          }
        />
      ) : (
        <section className="mt-6 max-w-2xl">
          <h2 className="font-titre text-lg font-semibold">E-mail</h2>
          {relance.origine_contenu && (
            <p className="text-sm text-stone-500">{ORIGINES[relance.origine_contenu]}</p>
          )}
          <div className="mt-3 carte p-5 text-sm">
            <p className="font-medium">Objet : {apercu?.sujet}</p>
            <pre className="mt-3 whitespace-pre-wrap font-sans [overflow-wrap:anywhere] text-stone-800">{apercu?.texte}</pre>
          </div>
        </section>
      )}

      {modifiable && relance.contenu && apercu && facture.clients?.telephone && (
        <section className="carte mt-6 max-w-2xl p-5">
          <h2 className="font-titre text-lg font-semibold">Relancer par WhatsApp</h2>
          <p className="mt-1 text-sm text-stone-600">
            WhatsApp s’ouvre sur la conversation de {facture.clients.nom} (
            {formaterTelephone(facture.clients.telephone)}) avec le texte enregistré ci-dessus. Vous
            l’envoyez vous-même, puis vous le signalez ici.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={lienWhatsApp(facture.clients.telephone, apercu.texte)}
              target="_blank"
              rel="noopener noreferrer"
              className={`btn ${facture.clients.email ? "btn-secondaire" : "btn-primaire"}`}
            >
              1. Ouvrir WhatsApp
            </a>
            <BoutonAction
              url={`/api/relances/${relance.id}/statut`}
              corps={{ statut: "envoyee" }}
              libelle="2. C’est envoyé"
              libelleEnCours="Enregistrement…"
              confirmation="La relance sera marquée comme envoyée aujourd’hui, et la suivante sera calculée à partir de cette date."
              succes="Relance marquée comme envoyée."
              variante="secondaire"
            />
          </div>
        </section>
      )}

      {modifiable && relance.contenu && !facture.clients?.email && !facture.clients?.telephone && (
        <p className="mt-6 max-w-2xl alerte alerte-erreur">
          Ce client n’a ni e-mail ni téléphone : ajoutez-en un sur sa fiche pour pouvoir le relancer.
        </p>
      )}

      {relance.contenu && relance.statut !== "annulee" && facture.clients?.email && (
        <PiecesJointesRelance
          relanceId={relance.id}
          pieces={pieces}
          joindreFacture={facture.fichier_chemin ? relance.joindre_facture : null}
          modifiable={modifiable}
        />
      )}
    </main>
  );
}
