import Link from "next/link";
import { redirect } from "next/navigation";
import CadreAcces from "@/components/CadreAcces";
import FormulaireConnexion from "@/components/FormulaireConnexion";
import PanneauConnexion from "@/components/PanneauConnexion";
import { creerClientServeur } from "@/lib/supabase/server";

export const metadata = { title: "Connexion · Dunly" };

export default async function Connexion({
  searchParams,
}: {
  searchParams: Promise<{ erreur?: string }>;
}) {
  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/tableau-de-bord");
  }

  const { erreur } = await searchParams;

  return (
    <CadreAcces panneau={<PanneauConnexion />}>
      <h1 className="font-titre text-3xl leading-tight font-bold tracking-tight text-cacao sm:text-4xl">
        Content de vous revoir.
      </h1>
      <p className="mt-2 text-brun">Retrouvez vos factures, vos paiements et vos relances.</p>

      <FormulaireConnexion erreurLien={erreur === "lien-invalide"} />

      <p className="mt-8 border-t border-grege pt-6 text-sm text-brun">
        Pas encore de compte ?{" "}
        <Link href="/inscription" className="lien">
          Créer le compte de mon entreprise
        </Link>
      </p>
    </CadreAcces>
  );
}
