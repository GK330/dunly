import Link from "next/link";
import EditeurDocument from "@/components/EditeurDocument";
import { numeroAutomatique } from "@/lib/documents";
import { aujourdhuiParis } from "@/lib/facture";
import { creerClientServeur } from "@/lib/supabase/server";
import { estUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

export default async function CreerFacture({
  searchParams,
}: {
  searchParams: Promise<{ client?: string }>;
}) {
  const { client } = await searchParams;
  const supabase = await creerClientServeur();
  const aujourdhui = aujourdhuiParis();

  const [{ data: clients }, numeroPropose] = await Promise.all([
    supabase.from("clients").select("id, nom").order("nom"),
    numeroAutomatique(supabase, "facture", aujourdhui),
  ]);

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
      <Link href="/factures" className="lien">
        ← Retour aux factures
      </Link>
      <h1 className="titre-page mt-4">Créer une facture</h1>
      <p className="mt-2 text-brun">
        Le PDF est fabriqué avec votre logo, vos coordonnées et vos modalités de paiement (
        <Link href="/parametres" className="lien">
          Paramètres
        </Link>
        ). Vous pourrez ensuite l’envoyer au client.
      </p>

      <div className="mt-6">
        <EditeurDocument
          type="facture"
          clients={clients ?? []}
          clientInitial={estUuid(client) ? client : undefined}
          aujourdhui={aujourdhui}
          numeroPropose={numeroPropose}
        />
      </div>
    </main>
  );
}
