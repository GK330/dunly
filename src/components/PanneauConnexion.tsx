// Ce que Dunly fait autour d'une échéance, dans l'ordre où cela arrive
const SUIVI = [
  { moment: "La veille", texte: "Rappel de l’échéance envoyé, RIB joint" },
  { moment: "Au paiement", texte: "Reçu envoyé au client, reste à payer recalculé" },
  { moment: "En retard", texte: "Relance rédigée, en attente de votre accord" },
];

export default function PanneauConnexion() {
  return (
    <>
      <p className="font-mono text-xs tracking-[0.2em] text-abricot/80 uppercase">Devis · Factures · Relances</p>
      <h2 className="mt-5 font-titre text-4xl leading-[1.05] font-bold tracking-tight xl:text-5xl">
        Vos factures payées,
        <br />
        <span className="text-mandarine">sans courir après.</span>
      </h2>

      <div className="ticket-ombre mt-10">
        <div className="ticket bg-papier px-6 pt-6 pb-9 text-cacao">
          <p className="font-mono text-xs font-semibold tracking-[0.18em] text-mandarine-fonce uppercase">
            Autour de chaque échéance
          </p>
          <ol className="mt-4 divide-y divide-dashed divide-cacao/15 border-y border-dashed border-cacao/25">
            {SUIVI.map((etape) => (
              <li key={etape.moment} className="grid grid-cols-[6.5rem_1fr] items-baseline gap-3 py-3">
                <span className="font-mono text-xs text-brun">{etape.moment}</span>
                <span className="text-sm">{etape.texte}</span>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-sm font-medium">Rien ne part sans vous, tant que vous le souhaitez.</p>
        </div>
      </div>
    </>
  );
}
