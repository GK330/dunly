import Link from "next/link";
import EditeurDocument from "@/components/EditeurDocument";
import { numeroAutomatique } from "@/lib/documents";
import { aujourdhuiParis } from "@/lib/facture";
import { creerClientServeur } from "@/lib/supabase/server";
import { estUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

export default async function NouveauDevis({
  searchParams,
}: {
  searchParams: Promise<{ client?: string }>;
}) {
  const { client } = await searchParams;
  const supabase = await creerClientServeur();
  const aujourdhui = aujourdhuiParis();

  const [{ data: clients }, numeroPropose] = await Promise.all([
    supabase.from("clients").select("id, nom").order("nom"),
    numeroAutomatique(supabase, "devis", aujourdhui),
  ]);

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
      <Link href="/devis" className="lien">
        ← Retour aux devis
      </Link>
      <h1 className="titre-page mt-4">Nouveau devis</h1>
      <p className="mt-2 text-brun">
        Quand le client accepte, le devis devient une facture en un clic, avec les mêmes lignes.
      </p>

      <div className="mt-6">
        <EditeurDocument
          type="devis"
          clients={clients ?? []}
          clientInitial={estUuid(client) ? client : undefined}
          aujourdhui={aujourdhui}
          numeroPropose={numeroPropose}
        />
      </div>
    </main>
  );
}
