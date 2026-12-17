import { redirect } from "next/navigation";
import CompteParametres from "@/components/CompteParametres";
import FormulaireParametres from "@/components/FormulaireParametres";
import RibParametres from "@/components/RibParametres";
import TelegramParametres from "@/components/TelegramParametres";
import { adresseExpediteur } from "@/lib/messagerie";
import { lireParametres } from "@/lib/parametres";
import { creerClientServeur } from "@/lib/supabase/server";
import { jetonTelegram, lireLiaison } from "@/lib/telegram";

export default async function PageParametres() {
  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/connexion");
  }

  const parametres = await lireParametres(supabase, user.id);
  const boite = adresseExpediteur();

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-6 sm:py-10">
      <h1 className="titre-page">Paramètres</h1>

      <section className="carte mt-6 p-5">
        <h2 className="font-titre text-lg font-semibold">Boîte d’envoi</h2>
        {boite ? (
          <p className="mt-1 text-sm text-stone-600">
            Les relances, les reçus et les notifications partent de{" "}
            <span className="font-medium text-cacao">{boite}</span>, et les réponses de vos clients
            y sont lues.
          </p>
        ) : (
          <p className="mt-3 alerte alerte-attente">
            Aucune boîte configurée : aucun e-mail ne peut partir. Renseignez GMAIL_ADRESSE et
            GMAIL_MOT_DE_PASSE dans les variables d’environnement.
          </p>
        )}
      </section>

      <div className="mt-6">
        <FormulaireParametres parametres={parametres} />
      </div>

      <div className="mt-6">
        <TelegramParametres
          relie={lireLiaison(user.app_metadata) !== null}
          disponible={jetonTelegram() !== null}
        />
      </div>

      <div className="mt-6">
        <CompteParametres />
      </div>

      <div className="mt-6">
        <RibParametres nom={parametres.rib_chemin ? (parametres.rib_nom ?? "RIB") : null} />
      </div>
    </main>
  );
}
