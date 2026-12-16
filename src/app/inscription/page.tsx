import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import FormulaireInscription from "@/components/FormulaireInscription";
import { creerClientServeur } from "@/lib/supabase/server";

export const metadata = { title: "Créer un compte · Dunly" };

export default async function Inscription() {
  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/tableau-de-bord");
  }

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg">
        <Link href="/" aria-label="Dunly, accueil">
          <Image
            src="/dunly-logo-favicons/dunly-logo.svg"
            alt="Dunly"
            width={1260}
            height={345}
            priority
            unoptimized
            className="h-10 w-auto"
          />
        </Link>

        <h1 className="mt-8 font-titre text-3xl leading-tight font-bold tracking-tight text-cacao">
          Créez le compte de votre entreprise
        </h1>
        <p className="mt-2 text-brun">
          Trois minutes. Ces informations figurent ensuite sur vos devis, vos factures et vos e-mails.
        </p>

        <div className="carte mt-6 p-6">
          <FormulaireInscription />
        </div>

        <p className="mt-5 text-center text-sm text-brun">
          Déjà un compte ?{" "}
          <Link href="/connexion" className="lien">
            Se connecter
          </Link>
        </p>
      </div>
    </main>
  );
}
