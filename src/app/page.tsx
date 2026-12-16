import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { creerClientServeur } from "@/lib/supabase/server";

export const metadata = {
  title: "Dunly · Vos factures payées, sans courir après",
  description:
    "Devis, factures, paiements et relances des impayés. Dunly suit chaque facture jusqu'au dernier paiement et relance vos clients à votre place.",
};

const HISTOIRE = [
  {
    moment: "Le 3 du mois",
    titre: "Le travail est livré, la facture est partie.",
    texte:
      "Le client est content. Il a promis de payer « dans la semaine ». Vous passez au projet suivant, l’esprit tranquille.",
  },
  {
    moment: "Le 28",
    titre: "Toujours rien sur le compte.",
    texte:
      "Vous vous en rendez compte en préparant les salaires. Il faut retrouver la facture, vérifier ce qui a déjà été versé, et écrire un message qui ne froisse personne.",
  },
  {
    moment: "Un mois plus tard",
    titre: "Vous relancez, mal à l’aise.",
    texte:
      "Trop tard, trop sec, ou pas du tout. Pendant ce temps, trois autres factures ont dépassé leur échéance sans que personne ne le voie.",
  },
];

const ETAPES = [
  {
    titre: "Vous créez le devis",
    texte: "Lignes, quantités, total. Le PDF porte votre logo et vos coordonnées.",
  },
  {
    titre: "Le devis devient une facture",
    texte: "Un clic. Elle part par e-mail, ou par WhatsApp si votre client préfère.",
  },
  {
    titre: "Dunly prévient avant l’échéance",
    texte: "La veille, votre client reçoit un rappel courtois avec la facture et votre RIB.",
  },
  {
    titre: "Dunly relance en cas de retard",
    texte: "Le message est rédigé pour vous, au bon ton. Vous le relisez, puis il part.",
  },
  {
    titre: "Vous encaissez",
    texte: "Paiement en une ou plusieurs fois : le reste dû se met à jour et le reçu est prêt.",
  },
];

const ATOUTS = [
  {
    titre: "Des relances qui ne se trompent pas",
    texte:
      "Le montant, le numéro et les dates viennent toujours de votre facture, jamais du texte rédigé automatiquement.",
  },
  {
    titre: "Les paiements en plusieurs fois",
    texte: "Un acompte, puis le solde : chaque versement a son reçu, et la relance ne réclame que le reste.",
  },
  {
    titre: "Francs CFA et euros",
    texte: "Vos montants en FCFA, avec l’équivalent en euros à côté pour ceux qui en ont besoin.",
  },
  {
    titre: "Les réponses rangées",
    texte: "« Je paie vendredi », « je conteste » : chaque réponse est classée et la relance s’adapte.",
  },
  {
    titre: "Vos dépenses aussi",
    texte: "Ce qui rentre, ce qui sort, ce qu’il vous reste : un tableau de bord, sans tableur.",
  },
  {
    titre: "Rien ne part sans vous",
    texte: "Tant que vous le souhaitez, chaque relance attend votre accord avant d’être envoyée.",
  },
];

function Logo({ className }: { className: string }) {
  return (
    <Image
      src="/dunly-logo-favicons/dunly-logo.svg"
      alt="Dunly"
      width={1260}
      height={345}
      priority
      unoptimized
      className={className}
    />
  );
}

// Aperçu d'une facture suivie : montre le produit sans capture d'écran
function ApercuFacture() {
  return (
    <div className="carte relative mx-auto w-full max-w-sm rotate-1 p-5 shadow-xl shadow-cacao/10">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-wide text-brun uppercase">Facture FAC-2026-014</p>
          <p className="mt-1 font-titre text-lg font-semibold text-cacao">Atelier Koffi</p>
        </div>
        <span className="rounded-full bg-abricot px-3 py-1 text-xs font-semibold text-mandarine-fonce">
          En retard de 6 jours
        </span>
      </div>

      <p className="mt-5 font-titre text-3xl font-bold text-cacao">350 000 FCFA</p>
      <p className="text-sm text-brun">533,57 €</p>

      <div className="mt-4 h-2 overflow-hidden rounded-full bg-grege">
        <div className="h-full w-2/5 rounded-full bg-mandarine" />
      </div>
      <div className="mt-2 flex justify-between text-sm">
        <span className="text-brun">Déjà réglé : 140 000</span>
        <span className="font-semibold text-cacao">Reste : 210 000</span>
      </div>

      <div className="mt-5 rounded-xl border border-grege bg-papier p-3">
        <p className="text-xs font-semibold text-mandarine-fonce">Relance prête · à relire</p>
        <p className="mt-1 text-sm text-cacao-clair">
          « Bonjour, sauf erreur de notre part, il reste 210 000 FCFA à régler sur la facture
          FAC-2026-014… »
        </p>
      </div>
    </div>
  );
}

export default async function Accueil() {
  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/tableau-de-bord");
  }

  return (
    <main className="flex-1">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Logo className="h-9 w-auto" />
        <nav className="flex items-center gap-2 sm:gap-3">
          <Link href="/connexion" className="btn btn-secondaire">
            Se connecter
          </Link>
          <Link href="/inscription" className="btn btn-primaire hidden sm:inline-flex">
            Créer un compte
          </Link>
        </nav>
      </header>

      <section className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 pt-10 pb-20 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:pt-16">
        <div>
          <p className="text-sm font-semibold tracking-wide text-mandarine-fonce uppercase">
            Facturation et relances pour les petites entreprises
          </p>
          <h1 className="mt-4 font-titre text-5xl leading-[1.05] font-bold tracking-tight text-balance text-cacao sm:text-6xl">
            Vos factures payées, <span className="text-mandarine-fonce">sans courir après.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-brun">
            Dunly suit chaque facture, du devis au dernier paiement. Il prévient votre client avant
            l’échéance et le relance à votre place quand il est en retard.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/inscription" className="btn btn-primaire">
              Créer le compte de mon entreprise
            </Link>
            <a href="#histoire" className="btn btn-secondaire">
              Voir comment ça marche
            </a>
          </div>
        </div>
        <ApercuFacture />
      </section>

      <section id="histoire" className="border-y border-grege bg-white/60 py-20">
        <div className="mx-auto w-full max-w-4xl px-4 sm:px-6">
          <h2 className="font-titre text-3xl font-bold tracking-tight text-balance text-cacao sm:text-4xl">
            Vous connaissez cette histoire.
          </h2>
          <p className="mt-3 max-w-2xl text-brun">
            Elle arrive à presque toutes les entreprises qui facturent. Pas par négligence : par
            manque de temps.
          </p>

          <ol className="mt-10 space-y-8 border-l-2 border-grege pl-6 sm:pl-8">
            {HISTOIRE.map((scene) => (
              <li key={scene.moment} className="relative">
                <span className="absolute top-1.5 -left-[31px] h-3 w-3 rounded-full bg-mandarine ring-4 ring-papier sm:-left-[39px]" />
                <p className="text-sm font-semibold tracking-wide text-mandarine-fonce uppercase">
                  {scene.moment}
                </p>
                <h3 className="mt-1 font-titre text-xl font-semibold text-cacao">{scene.titre}</h3>
                <p className="mt-1 max-w-2xl text-brun">{scene.texte}</p>
              </li>
            ))}
          </ol>

          <p className="mt-12 max-w-2xl font-titre text-2xl leading-snug font-semibold text-balance text-cacao">
            L’argent était dû. Il manquait seulement quelqu’un pour s’en souvenir au bon moment.{" "}
            <span className="text-mandarine-fonce">C’est le travail de Dunly.</span>
          </p>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6">
        <h2 className="font-titre text-3xl font-bold tracking-tight text-cacao sm:text-4xl">
          La même histoire, avec Dunly.
        </h2>
        <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {ETAPES.map((etape, rang) => (
            <li key={etape.titre} className="carte p-5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-abricot font-titre font-bold text-mandarine-fonce">
                {rang + 1}
              </span>
              <h3 className="mt-3 font-titre font-semibold text-cacao">{etape.titre}</h3>
              <p className="mt-1 text-sm text-brun">{etape.texte}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-t border-grege bg-white/60 py-20">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <h2 className="font-titre text-3xl font-bold tracking-tight text-cacao sm:text-4xl">
            Pensé pour ceux qui n’ont pas de service comptable.
          </h2>
          <div className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {ATOUTS.map((atout) => (
              <div key={atout.titre}>
                <h3 className="font-titre text-lg font-semibold text-cacao">{atout.titre}</h3>
                <p className="mt-1 text-brun">{atout.texte}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-3xl px-4 py-20 text-center sm:px-6">
        <h2 className="font-titre text-3xl font-bold tracking-tight text-balance text-cacao sm:text-4xl">
          Votre prochaine facture mérite d’être payée à l’heure.
        </h2>
        <p className="mt-3 text-brun">
          Créez le compte de votre entreprise avec son adresse e-mail, son logo et ses coordonnées.
          Votre premier devis est prêt en quelques minutes.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/inscription" className="btn btn-primaire">
            Créer mon compte
          </Link>
          <Link href="/connexion" className="btn btn-secondaire">
            J’ai déjà un compte
          </Link>
        </div>
      </section>

      <footer className="border-t border-grege py-8">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 text-sm text-brun sm:px-6">
          <Logo className="h-6 w-auto" />
          <p>Devis, factures, paiements et relances.</p>
        </div>
      </footer>
    </main>
  );
}
