import Image from "next/image";
import Link from "next/link";

// Cadre commun à la connexion et à l'inscription : un panneau sombre à gauche, le formulaire à droite
export default function CadreAcces({
  panneau,
  question,
  lien,
  children,
}: {
  panneau: React.ReactNode;
  question: string;
  lien: { href: string; texte: string };
  children: React.ReactNode;
}) {
  return (
    <main className="grid flex-1 gap-3 p-3 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col px-3 pt-2 pb-2 sm:px-8 lg:min-h-[calc(100dvh-1.5rem)] lg:px-12">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" aria-label="Dunly, accueil">
            <Image
              src="/dunly-logo-favicons/dunly-logo.svg"
              alt="Dunly"
              width={1260}
              height={345}
              priority
              unoptimized
              className="h-8 w-auto"
            />
          </Link>
          <p className="text-right text-sm text-brun">
            <span className="hidden sm:inline">{question} </span>
            <Link href={lien.href} className="lien whitespace-nowrap">
              {lien.texte}
            </Link>
          </p>
        </div>

        <div className="accueil-monter mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-6">
          {children}
        </div>

        <p className="text-center text-xs text-brun lg:text-left">
          © 2026 Dunly · Fait par <span className="font-semibold text-cacao">KODE</span>
        </p>
      </div>

      <aside className="relative order-first hidden overflow-hidden rounded-[2rem] bg-cacao text-papier lg:sticky lg:top-3 lg:flex lg:h-[calc(100dvh-1.5rem)] lg:flex-col lg:justify-center lg:px-12 lg:py-6 xl:px-16">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-40 -left-32 h-[34rem] w-[34rem] rounded-full bg-mandarine/25 blur-3xl"
        />
        <div className="relative mx-auto w-full max-w-lg">{panneau}</div>
      </aside>
    </main>
  );
}
