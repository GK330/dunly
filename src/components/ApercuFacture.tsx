// Facture d'exemple qui prend le nom, les coordonnées et le logo saisis à l'inscription
export default function ApercuFacture({
  entreprise,
  coordonnees,
  logo,
}: {
  entreprise: string;
  coordonnees: string;
  logo: string | null;
}) {
  const lignes = coordonnees
    .split("\n")
    .map((ligne) => ligne.trim())
    .filter(Boolean)
    .slice(0, 4);

  return (
    <>
      <p className="font-mono text-xs tracking-[0.2em] text-abricot/80 uppercase">Aperçu en direct</p>
      <h2 className="mt-3 font-titre text-2xl leading-[1.08] font-bold tracking-tight xl:text-3xl">
        Votre première facture, <span className="text-mandarine">déjà à votre nom.</span>
      </h2>

      <div className="mt-6 rounded-2xl bg-white p-6 text-cacao shadow-2xl shadow-black/40">
        <div className="flex items-start justify-between gap-6">
          <div className="min-w-0">
            <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-lg border border-dashed border-cacao/25 bg-papier">
              {logo ? (
                // Aperçu d'un fichier local : next/image ne sait pas le servir
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logo} alt="" className="max-h-full max-w-full object-contain" />
              ) : (
                <span className="font-mono text-[0.6rem] text-brun">LOGO</span>
              )}
            </div>
            <p
              className={`mt-3 truncate font-titre text-lg font-semibold ${entreprise.trim() ? "" : "text-brun/50"}`}
            >
              {entreprise.trim() || "Votre entreprise"}
            </p>
            {lignes.length > 0 ? (
              lignes.map((ligne, rang) => (
                <p key={rang} className="truncate text-xs leading-relaxed text-brun">
                  {ligne}
                </p>
              ))
            ) : (
              <div aria-hidden className="mt-1.5 space-y-1.5">
                <div className="h-2 w-36 rounded-full bg-grege" />
                <div className="h-2 w-28 rounded-full bg-grege" />
                <div className="h-2 w-32 rounded-full bg-grege" />
              </div>
            )}
          </div>
          <div className="shrink-0 text-right">
            <p className="font-titre text-xl font-bold tracking-tight">FACTURE</p>
            <p className="mt-1 font-mono text-xs text-brun">FAC-2026-001</p>
            <p className="mt-4 text-xs text-brun">Facturé à</p>
            <p className="text-sm font-medium">Client exemple</p>
          </div>
        </div>

        <div className="mt-5 border-y border-grege py-3">
          <div className="flex justify-between font-mono text-[0.65rem] tracking-wider text-brun uppercase">
            <span>Désignation</span>
            <span>Montant</span>
          </div>
          <div className="mt-2 flex justify-between text-sm">
            <span>Prestation d’exemple</span>
            <span className="font-mono">350 000</span>
          </div>
        </div>

        <div className="mt-4 flex items-end justify-between">
          <p className="text-xs text-brun">Échéance à 30 jours</p>
          <div className="text-right">
            <p className="font-titre text-2xl font-bold tracking-tight">
              350 000 <span className="text-base font-semibold text-brun">FCFA</span>
            </p>
            <p className="font-mono text-xs text-brun">533,57 €</p>
          </div>
        </div>
      </div>

      <p className="mt-4 text-sm text-papier/70">
        Elle se remplit pendant que vous tapez. Client et montant sont des exemples.
      </p>
    </>
  );
}
