import Link from "next/link";
import { notFound } from "next/navigation";
import FormulaireMessage from "@/components/FormulaireMessage";
import { formaterDate, formaterMontant } from "@/lib/facture";
import { texteParDefaut } from "@/lib/message-libre";
import { lireParametres, signatureRelances } from "@/lib/parametres";
import { creerClientServeur } from "@/lib/supabase/server";
import { estUuid } from "@/lib/validation";

type FactureDuClient = { id: string; numero: string | null; montant_ttc: number | null; fichier_chemin: string | null };
type RecuDuClient = { id: string; facture_id: string; montant: number; paye_le: string; recu_numero: string | null };

// Message libre à un client : suivi, envoi de documents, proposition de services
export default async function MessageClient({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!estUuid(id)) notFound();

  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: client } = await supabase
    .from("clients")
    .select("id, nom, email")
    .eq("id", id)
    .maybeSingle<{ id: string; nom: string; email: string | null }>();

  if (!client || !user) notFound();

  const [parametres, { data: donneesFactures }] = await Promise.all([
    lireParametres(supabase, user.id),
    supabase
      .from("factures")
      .select("id, numero, montant_ttc, fichier_chemin")
      .eq("client_id", id)
      .eq("brouillon", false)
      .order("emise_le", { ascending: false }),
  ]);

  const factures = (donneesFactures ?? []) as FactureDuClient[];

  const { data: donneesRecus } =
    factures.length > 0
      ? await supabase
          .from("paiements")
          .select("id, facture_id, montant, paye_le, recu_numero")
          .in("facture_id", factures.map((facture) => facture.id))
          .not("recu_numero", "is", null)
          .order("paye_le", { ascending: false })
      : { data: [] };

  const numeros = new Map(factures.map((facture) => [facture.id, facture.numero]));

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <Link href={`/clients/${client.id}`} className="lien">
        ← Retour à la fiche de {client.nom}
      </Link>

      <h1 className="titre-page mt-4">Écrire à {client.nom}</h1>

      {client.email ? (
        <FormulaireMessage
          clientId={client.id}
          destinataire={client.email}
          texteInitial={texteParDefaut(client.nom, signatureRelances(parametres))}
          ribDisponible={Boolean(parametres.rib_chemin)}
          factures={factures
            .filter((facture) => facture.fichier_chemin && facture.numero)
            .map((facture) => ({
              id: facture.id,
              libelle: `Facture ${facture.numero} · ${formaterMontant(facture.montant_ttc)}`,
            }))}
          recus={((donneesRecus ?? []) as RecuDuClient[]).map((recu) => ({
            id: recu.id,
            libelle: `Reçu ${recu.recu_numero} · ${formaterMontant(Number(recu.montant))} du ${formaterDate(recu.paye_le)} (facture ${numeros.get(recu.facture_id) ?? "—"})`,
          }))}
        />
      ) : (
        <p className="alerte alerte-attente mt-6">
          Ce client n’a pas d’adresse e-mail : ajoutez-la sur sa fiche pour lui écrire.
        </p>
      )}
    </main>
  );
}
