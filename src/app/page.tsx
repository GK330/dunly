import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { creerClientServeur } from "@/lib/supabase/server";

export const metadata = {
  title: "Dunly · Vos factures payées, sans courir après",
  description:
    "Devis, factures, paiements et relances des impayés. Dunly suit chaque facture jusqu'au dernier paiement et relance vos clients à votre place.",
};

type Ligne = { date: string; texte: string; montant?: string };

// La même facture, racontée deux fois : exemple illustratif, pas une statistique
const SANS_DUNLY: Ligne[] = [
  { date: "03 mars", texte: "Facture envoyée", montant: "350 000" },
  { date: "02 avr.", texte: "Échéance. Personne ne le remarque." },
  { date: "28 avr.", texte: "Vous découvrez l’impayé en faisant les comptes." },
  { date: "30 avr.", texte: "Relance écrite à la hâte. Pas de réponse." },
  { date: "29 mai", texte: "Toujours dehors", montant: "350 000" },
];

const AVEC_DUNLY: Ligne[] = [
  { date: "03 mars", texte: "Facture envoyée, PDF joint", montant: "350 000" },
  { date: "01 avr.", texte: "Rappel de l’échéance, RIB joint" },
  { date: "02 avr.", texte: "Acompte reçu, reçu envoyé", montant: "− 140 000" },
  { date: "05 avr.", texte: "Relance du reste, relue par vous" },
  { date: "09 avr.", texte: "Solde reçu, reçu envoyé", montant: "− 210 000" },
];

const DEMARRAGE = [
  {
    titre: "Créez le compte de votre entreprise",
    texte: "Nom, adresse e-mail, coordonnées et logo. Trois minutes.",
  },
  {
    titre: "Envoyez votre premier devis",
    texte: "Il porte déjà votre logo. Accepté, il devient une facture en un clic.",
  },
  {
    titre: "Laissez Dunly suivre l’échéance",
    texte: "Rappel la veille, relance en cas de retard, reçu à chaque paiement.",
  },
];

const AUSSI = [
  {
    titre: "Les réponses rangées",
    texte: "« Je paie vendredi », « je conteste » : chaque réponse est classée et la relance s’adapte.",
  },
  {
    titre: "Vos dépenses aussi",
    texte: "Ce qui rentre, ce qui sort, ce qu’il vous reste. Sans tableur.",
  },
  {
    titre: "Rien ne part sans vous",
    texte: "Tant que vous le souhaitez, chaque relance attend votre accord.",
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

// Facture suivie, telle qu'elle apparaît dans l'application
function FactureSuivie() {
  return (
    <div className="accueil-monter rounded-3xl bg-papier p-6 text-cacao shadow-2xl shadow-black/40 [animation-delay:0.25s] sm:p-7">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs tracking-wide text-brun">FAC-2026-014</p>
          <p className="mt-1 font-titre text-xl font-semibold">Atelier Koffi</p>
        </div>
        <span className="rounded-full bg-abricot px-3 py-1 text-xs font-semibold whitespace-nowrap text-mandarine-fonce">
          3 jours de retard
        </span>
      </div>

      <p className="mt-6 font-titre text-4xl font-bold tracking-tight">
        350 000 <span className="text-2xl font-semibold text-brun">FCFA</span>
      </p>
      <p className="font-mono text-sm text-brun">533,57 €</p>

      <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-grege">
        <div className="accueil-remplir h-full w-2/5 rounded-full bg-mandarine" />
      </div>
      <div className="mt-2 flex justify-between font-mono text-xs">
        <span className="text-brun">réglé 140 000</span>
        <span className="font-semibold">reste 210 000</span>
      </div>

      <div className="mt-6 rounded-2xl border border-grege bg-white p-4">
        <p className="flex items-center gap-2 text-xs font-semibold text-mandarine-fonce">
          <span className="h-1.5 w-1.5 rounded-full bg-mandarine" />
          Relance prête, à relire
        </p>
        <p className="mt-2 text-sm leading-relaxed text-cacao-clair">
          Bonjour, sauf erreur de notre part, il reste{" "}
          <span className="rounded bg-abricot px-1 font-medium whitespace-nowrap text-cacao">210 000 FCFA</span> à régler
          sur la facture <span className="rounded bg-abricot px-1 font-medium whitespace-nowrap text-cacao">FAC-2026-014</span>.
        </p>
      </div>
    </div>
  );
}

function Ticket({
  titre,
  lignes,
  conclusion,
  avecDunly,
}: {
  titre: string;
  lignes: Ligne[];
  conclusion: string;
  avecDunly: boolean;
}) {
  return (
    <div className={`ticket-ombre ${avecDunly ? "lg:-translate-y-4" : ""}`}>
      <div className={`ticket relative px-6 pt-6 pb-9 sm:px-7 ${avecDunly ? "bg-white" : "bg-[#f3ece4]"}`}>
        <p
          className={`font-mono text-xs font-semibold tracking-[0.18em] uppercase ${
            avecDunly ? "text-mandarine-fonce" : "text-brun"
          }`}
        >
          {titre}
        </p>
        <p className="mt-1 font-mono text-xs text-brun">Facture FAC-2026-014 · échéance 02 avr.</p>

        <ol className="mt-5 divide-y divide-dashed divide-cacao/15 border-y border-dashed border-cacao/25">
          {lignes.map((ligne) => (
            <li key={ligne.date} className="grid grid-cols-[4.2rem_1fr_auto] items-baseline gap-3 py-3">
              <span className="font-mono text-xs text-brun">{ligne.date}</span>
              <span className={`text-sm ${avecDunly ? "text-cacao" : "text-cacao-clair"}`}>{ligne.texte}</span>
              <span className="font-mono text-sm font-semibold text-cacao">{ligne.montant ?? ""}</span>
            </li>
          ))}
        </ol>

        <div className="mt-5 flex items-end justify-between gap-4">
          <p className={`max-w-[15rem] text-sm font-medium ${avecDunly ? "text-cacao" : "text-brun"}`}>
            {conclusion}
          </p>
          {avecDunly ? (
            <span className="-rotate-6 rounded-md border-2 border-mandarine px-3 py-1 font-mono text-sm font-bold tracking-widest text-mandarine-fonce">
              SOLDÉE
            </span>
          ) : (
            <span className="font-mono text-sm font-bold text-brun">IMPAYÉE</span>
          )}
        </div>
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
      {/* Barre flottante aux bords arrondis, comme celle de l'application */}
      <header className="sticky top-3 z-40 px-3 sm:px-5">
        <div className="entete mx-auto flex w-full max-w-6xl items-center justify-between gap-3 rounded-full py-2 pr-2 pl-4 sm:pl-5">
          <Link href="/" aria-label="Dunly, accueil" className="flex shrink-0 items-center">
            <Logo className="h-7 w-auto sm:h-8" />
          </Link>
          <nav className="flex items-center gap-1">
            <a
              href="#destins"
              className="hidden rounded-full px-4 py-2 text-sm font-medium text-cacao-clair transition hover:bg-abricot/60 hover:text-cacao md:block"
            >
              Avant, après
            </a>
            <a
              href="#produit"
              className="hidden rounded-full px-4 py-2 text-sm font-medium text-cacao-clair transition hover:bg-abricot/60 hover:text-cacao md:block"
            >
              Le produit
            </a>
            <a
              href="#demarrer"
              className="hidden rounded-full px-4 py-2 text-sm font-medium text-cacao-clair transition hover:bg-abricot/60 hover:text-cacao md:block"
            >
              Démarrer
            </a>
            <Link
              href="/connexion"
              className="rounded-full px-3 py-2 text-sm font-semibold whitespace-nowrap text-cacao transition hover:bg-abricot/60 sm:px-4"
            >
              Se connecter
            </Link>
            <Link href="/inscription" className="btn btn-primaire whitespace-nowrap">
              <span className="sm:hidden">S’inscrire</span>
              <span className="hidden sm:inline">Créer un compte</span>
            </Link>
          </nav>
        </div>
      </header>

      {/* Ouverture : le bloc sombre porte la promesse, la facture suivie la prouve */}
      <section className="px-3 pt-5 sm:px-5">
        <div className="relative mx-auto w-full max-w-7xl overflow-hidden rounded-[2rem] bg-cacao text-papier sm:rounded-[2.75rem]">
          <div
            aria-hidden
            className="pointer-events-none absolute -top-40 -right-32 h-[34rem] w-[34rem] rounded-full bg-mandarine/25 blur-3xl"
          />
          <div className="relative mx-auto grid w-full max-w-6xl items-center gap-12 px-6 py-14 sm:px-10 sm:py-20 lg:grid-cols-[1.3fr_0.8fr] lg:py-24">
            <div className="accueil-monter">
              <p className="font-mono text-xs tracking-[0.2em] text-abricot/80 uppercase">
                Devis · Factures · Relances
              </p>
              <h1 className="mt-5 font-titre text-[2.6rem] leading-[1] font-bold tracking-tight sm:text-6xl lg:text-[3.5rem] xl:text-[4rem]">
                Vos factures payées,
                <br />
                <span className="text-mandarine">sans courir après.</span>
              </h1>
              <p className="mt-6 max-w-lg text-lg leading-relaxed text-papier/75">
                Dunly suit chaque facture, du devis au dernier paiement. Il prévient votre client avant
                l’échéance et le relance à votre place quand il est en retard.
              </p>
              <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-3">
                <Link href="/inscription" className="btn btn-primaire px-6 py-3 text-base">
                  Créer le compte de mon entreprise
                </Link>
                <a
                  href="#destins"
                  className="text-sm font-semibold text-papier underline decoration-papier/30 underline-offset-4 hover:decoration-mandarine"
                >
                  Voir la différence
                </a>
              </div>
            </div>
            <FactureSuivie />
          </div>
        </div>
      </section>

      {/* Deux destins pour la même facture */}
      <section id="destins" className="mx-auto w-full max-w-6xl scroll-mt-24 px-5 pt-24 pb-20 sm:px-8 sm:pt-32">
        <div className="max-w-2xl">
          <h2 className="font-titre text-4xl leading-[1.05] font-bold tracking-tight text-balance text-cacao sm:text-5xl">
            Une facture. Deux destins.
          </h2>
          <p className="mt-4 text-lg text-brun">
            Le travail est le même, le client est le même. La seule différence : quelqu’un s’est
            souvenu de l’échéance au bon moment.
          </p>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-2 lg:gap-10">
          <Ticket
            titre="Sans Dunly"
            lignes={SANS_DUNLY}
            conclusion="57 jours après l’échéance, rien n’est encaissé."
            avecDunly={false}
          />
          <Ticket
            titre="Avec Dunly"
            lignes={AVEC_DUNLY}
            conclusion="Tout est encaissé 7 jours après l’échéance."
            avecDunly
          />
        </div>
        <p className="mt-6 font-mono text-xs text-brun">Exemple illustratif, montants en FCFA.</p>
      </section>

      {/* Le produit, montré par ses propres écrans */}
      <section id="produit" className="scroll-mt-24 border-y border-grege bg-white/70 py-24">
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
          <h2 className="max-w-3xl font-titre text-4xl leading-[1.05] font-bold tracking-tight text-balance text-cacao sm:text-5xl">
            Pensé pour ceux qui n’ont pas de service comptable.
          </h2>

          <div className="mt-12 grid gap-5 lg:grid-cols-3">
            <article className="flex flex-col rounded-3xl border border-grege bg-papier p-6 lg:col-span-2">
              <div className="rounded-2xl border border-grege bg-white p-5">
                <p className="font-mono text-xs text-brun">Relance · niveau 1 · ton courtois</p>
                <p className="mt-3 leading-relaxed text-cacao-clair">
                  Bonjour <Jeton>Atelier Koffi</Jeton>, sauf erreur de notre part, la facture{" "}
                  <Jeton>FAC-2026-014</Jeton> du <Jeton>03/03/2026</Jeton> reste à régler pour{" "}
                  <Jeton>210 000 FCFA</Jeton>. Pourriez-vous nous dire quand le paiement est prévu ?
                </p>
              </div>
              <h3 className="mt-6 font-titre text-2xl font-semibold text-cacao">
                La relance est écrite pour vous. Les chiffres, eux, ne s’inventent pas.
              </h3>
              <p className="mt-2 max-w-xl text-brun">
                Le texte est rédigé automatiquement, au ton qui convient. Le nom, le numéro, la date
                et le montant viennent toujours de votre facture.
              </p>
            </article>

            <article className="flex flex-col rounded-3xl bg-cacao p-6 text-papier">
              <div className="rounded-2xl bg-white/10 p-5">
                <p className="font-titre text-4xl font-bold tracking-tight">350 000</p>
                <p className="font-mono text-xs tracking-widest text-abricot/80 uppercase">Francs CFA</p>
                <div className="my-4 border-t border-dashed border-papier/25" />
                <p className="font-titre text-2xl font-semibold text-mandarine">533,57 €</p>
              </div>
              <h3 className="mt-6 font-titre text-2xl font-semibold">Francs CFA et euros, côte à côte.</h3>
              <p className="mt-2 text-papier/70">
                Vos montants en FCFA, l’équivalent en euros juste à côté.
              </p>
            </article>

            <article className="flex flex-col rounded-3xl border border-grege bg-papier p-6">
              <div className="rounded-2xl border border-grege bg-white p-5">
                <div className="flex h-3 overflow-hidden rounded-full bg-grege">
                  <div className="w-2/5 bg-mandarine" />
                  <div className="w-3/5 border-l-2 border-white bg-mandarine/45" />
                </div>
                <ul className="mt-4 space-y-2 font-mono text-xs">
                  <li className="flex justify-between">
                    <span className="text-brun">02 avr. · acompte</span>
                    <span className="font-semibold text-cacao">140 000</span>
                  </li>
                  <li className="flex justify-between">
                    <span className="text-brun">09 avr. · solde</span>
                    <span className="font-semibold text-cacao">210 000</span>
                  </li>
                </ul>
              </div>
              <h3 className="mt-6 font-titre text-2xl font-semibold text-cacao">Payé en plusieurs fois.</h3>
              <p className="mt-2 text-brun">
                Chaque versement a son reçu. La relance ne réclame que le reste.
              </p>
            </article>

            <div className="grid gap-x-8 gap-y-6 rounded-3xl border border-grege bg-papier p-6 sm:grid-cols-3 lg:col-span-2">
              {AUSSI.map((point) => (
                <div key={point.titre}>
                  <h3 className="font-titre text-lg font-semibold text-cacao">{point.titre}</h3>
                  <p className="mt-1 text-sm text-brun">{point.texte}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Démarrage : trois étapes, dans cet ordre */}
      <section id="demarrer" className="mx-auto w-full max-w-6xl scroll-mt-24 px-5 py-24 sm:px-8">
        <h2 className="font-titre text-4xl leading-[1.05] font-bold tracking-tight text-cacao sm:text-5xl">
          Prêt ce soir.
        </h2>
        <ol className="mt-12 grid gap-10 md:grid-cols-3">
          {DEMARRAGE.map((etape, rang) => (
            <li key={etape.titre} className="border-t-2 border-cacao pt-5">
              <span className="font-mono text-sm font-semibold text-mandarine-fonce">Étape {rang + 1}</span>
              <h3 className="mt-2 font-titre text-xl font-semibold text-cacao">{etape.titre}</h3>
              <p className="mt-2 text-brun">{etape.texte}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="px-3 pb-6 sm:px-5">
        <div className="mx-auto w-full max-w-7xl rounded-[2rem] bg-mandarine px-6 py-16 text-center text-white sm:rounded-[2.75rem] sm:py-20">
          <h2 className="mx-auto max-w-3xl font-titre text-4xl leading-[1.05] font-bold tracking-tight text-balance sm:text-6xl">
            Votre prochaine facture mérite d’être payée à l’heure.
          </h2>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link
              href="/inscription"
              className="btn bg-cacao px-6 py-3 text-base text-papier hover:bg-cacao-clair"
            >
              Créer mon compte
            </Link>
            <Link
              href="/connexion"
              className="btn border border-white/50 px-6 py-3 text-base text-white hover:bg-white/15"
            >
              J’ai déjà un compte
            </Link>
          </div>
        </div>
      </section>

      <footer className="px-3 pb-3 sm:px-5 sm:pb-5">
        <div className="mx-auto w-full max-w-7xl rounded-[2rem] bg-cacao px-6 pt-14 pb-8 text-papier sm:rounded-[2.75rem] sm:px-12 sm:pt-16">
          <div className="grid gap-12 md:grid-cols-[1.6fr_1fr_1fr]">
            <div>
              <p className="font-titre text-3xl font-bold tracking-tight">
                Dunly<span className="text-mandarine">.</span>
              </p>
              <p className="mt-3 max-w-sm text-papier/70">
                Devis, factures, paiements et relances. Pour que le travail fait soit du travail payé.
              </p>
              <Link href="/inscription" className="btn btn-primaire mt-6">
                Créer le compte de mon entreprise
              </Link>
            </div>

            <nav aria-label="Le produit">
              <p className="font-mono text-xs tracking-[0.18em] text-abricot/70 uppercase">Le produit</p>
              <ul className="mt-4 space-y-3 text-sm">
                <li>
                  <a href="#destins" className="text-papier/85 transition hover:text-mandarine">
                    Avant, après
                  </a>
                </li>
                <li>
                  <a href="#produit" className="text-papier/85 transition hover:text-mandarine">
                    Ce que fait Dunly
                  </a>
                </li>
                <li>
                  <a href="#demarrer" className="text-papier/85 transition hover:text-mandarine">
                    Démarrer en trois étapes
                  </a>
                </li>
              </ul>
            </nav>

            <nav aria-label="Votre compte">
              <p className="font-mono text-xs tracking-[0.18em] text-abricot/70 uppercase">Votre compte</p>
              <ul className="mt-4 space-y-3 text-sm">
                <li>
                  <Link href="/connexion" className="text-papier/85 transition hover:text-mandarine">
                    Se connecter
                  </Link>
                </li>
                <li>
                  <Link href="/inscription" className="text-papier/85 transition hover:text-mandarine">
                    Créer un compte
                  </Link>
                </li>
              </ul>
            </nav>
          </div>

          <div className="mt-14 flex flex-wrap items-center justify-between gap-3 border-t border-papier/15 pt-6 text-sm text-papier/60">
            <p>© 2026 Dunly</p>
            <p>
              Fait par <span className="font-titre font-bold tracking-wide text-papier">KODE</span>
            </p>
          </div>
        </div>
      </footer>
    </main>
  );
}

// Valeur tirée de la facture, mise en évidence dans le texte d'une relance
function Jeton({ children }: { children: React.ReactNode }) {
  return <span className="rounded bg-abricot px-1.5 py-0.5 font-medium whitespace-nowrap text-cacao">{children}</span>;
}
