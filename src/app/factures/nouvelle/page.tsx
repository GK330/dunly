import Link from "next/link";
import FormulaireFacture from "@/components/FormulaireFacture";
import { creerClientServeur } from "@/lib/supabase/server";

export default async function NouvelleFacture() {
  const supabase = await creerClientServeur();
  const { data: clients } = await supabase.from("clients").select("id, nom").order("nom");

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-6 sm:py-10">
      <Link href="/factures" className="lien">
        ← Retour aux factures
      </Link>
      <h1 className="titre-page mt-4">Enregistrer une facture existante</h1>
      <p className="mt-2 text-brun">
        Pour une facture déjà faite ailleurs, sans PDF. Pour en fabriquer une nouvelle,{" "}
        <Link href="/factures/creer" className="lien">
          créez-la ici
        </Link>
        .
      </p>
      <div className="mt-6">
        <FormulaireFacture clients={clients ?? []} />
      </div>
    </main>
  );
}
