import { formaterMontant } from "@/lib/facture";
import { formaterEuros } from "@/lib/paiements";

// Montant en francs CFA, suivi de son équivalent en euros (parité fixe).
// L'équivalent n'est affiché que dans l'application, jamais dans les e-mails aux clients.
export default function Montant({
  valeur,
  className = "",
}: {
  valeur: number | null;
  className?: string;
}) {
  if (valeur === null) return <span className={className}>—</span>;

  return (
    <span className={className}>
      {formaterMontant(Number(valeur))}{" "}
      <span className="font-normal whitespace-nowrap text-stone-500">· {formaterEuros(Number(valeur))}</span>
    </span>
  );
}
