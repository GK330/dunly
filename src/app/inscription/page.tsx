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

  return <FormulaireInscription />;
}
