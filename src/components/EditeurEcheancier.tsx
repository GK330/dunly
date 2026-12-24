"use client";

import { Plus, Trash } from "@phosphor-icons/react";
import { ECHEANCES_MAX, repartirEnPartsEgales } from "@/lib/echeancier";
import { ajouterJours, formaterMontant } from "@/lib/facture";
import { analyserMontant } from "@/lib/validation";

// Échéance en cours de saisie : montant tel que tapé, relu par le serveur
export type TrancheSaisie = { date: string; montant: string };

type Props = {
  // null : la facture se paie en une fois
  valeur: TrancheSaisie[] | null;
  onChange: (valeur: TrancheSaisie[] | null) => void;
  // Montant TTC de la facture (null tant qu'il est illisible)
  montantTotal: number | null;
  // Date proposée pour la première échéance quand on active le paiement en plusieurs fois
  premiereDate: string;
  // Préfixe des identifiants de champs, unique sur la page
  prefixe: string;
};

function enCentimes(montant: number): number {
  return Math.round(montant * 100);
}

function montantSaisi(texte: string): number {
  return analyserMontant(texte) ?? 0;
}

// Montant pré-rempli dans un champ : entier sans séparateur, relu tel quel par le serveur
function texteMontant(montant: number): string {
  return String(montant).replace(".", ",");
}

export default function EditeurEcheancier({ valeur, onChange, montantTotal, premiereDate, prefixe }: Props) {
  const total = montantTotal ?? 0;

  function repartir(tranches: TrancheSaisie[]): TrancheSaisie[] {
    if (total <= 0) return tranches;
    const parts = repartirEnPartsEgales(total, tranches.length);
    return tranches.map((tranche, rang) => ({ ...tranche, montant: texteMontant(parts[rang]) }));
  }

  function activer(actif: boolean) {
    if (!actif) {
      onChange(null);
      return;
    }

    const debut = premiereDate || new Date().toISOString().slice(0, 10);
    onChange(
      repartir([
        { date: debut, montant: "" },
        { date: ajouterJours(debut, 30), montant: "" },
      ])
    );
  }

  function modifier(rang: number, champ: keyof TrancheSaisie, texte: string) {
    if (!valeur) return;
    onChange(valeur.map((tranche, i) => (i === rang ? { ...tranche, [champ]: texte } : tranche)));
  }

  function ajouter() {
    if (!valeur) return;
    const derniere = valeur[valeur.length - 1]?.date;
    onChange(repartir([...valeur, { date: derniere ? ajouterJours(derniere, 30) : "", montant: "" }]));
  }

  function retirer(rang: number) {
    if (!valeur) return;
    onChange(repartir(valeur.filter((_, i) => i !== rang)));
  }

  const somme = (valeur ?? []).reduce((acc, tranche) => acc + enCentimes(montantSaisi(tranche.montant)), 0);
  const ecart = enCentimes(total) - somme;

  return (
    <div className="flex flex-col gap-3">
      <label className="flex items-center gap-2 font-medium">
        <input
          type="checkbox"
          checked={valeur !== null}
          onChange={(e) => activer(e.target.checked)}
          className="size-4"
        />
        Payer en plusieurs fois
      </label>

      {valeur && (
        <div className="flex flex-col gap-3 rounded-xl border border-grege p-3">
          {valeur.map((tranche, rang) => (
            <div key={rang} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
              <div>
                <label htmlFor={`${prefixe}-date-${rang}`} className="block text-sm font-medium">
                  Échéance {rang + 1}
                </label>
                <input
                  id={`${prefixe}-date-${rang}`}
                  type="date"
                  value={tranche.date}
                  onChange={(e) => modifier(rang, "date", e.target.value)}
                  className="champ mt-1"
                />
              </div>
              <div>
                <label htmlFor={`${prefixe}-montant-${rang}`} className="block text-sm font-medium">
                  Montant (FCFA)
                </label>
                <input
                  id={`${prefixe}-montant-${rang}`}
                  inputMode="decimal"
                  value={tranche.montant}
                  onChange={(e) => modifier(rang, "montant", e.target.value)}
                  className="champ mt-1"
                />
              </div>
              <button
                type="button"
                onClick={() => retirer(rang)}
                disabled={valeur.length <= 2}
                aria-label={`Retirer l'échéance ${rang + 1}`}
                title="Retirer l'échéance"
                className="btn btn-secondaire px-3 disabled:opacity-40"
              >
                <Trash className="size-4" aria-hidden />
              </button>
            </div>
          ))}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={ajouter}
              disabled={valeur.length >= ECHEANCES_MAX}
              className="btn btn-secondaire"
            >
              <Plus className="size-4" aria-hidden /> Ajouter une échéance
            </button>
            <button
              type="button"
              onClick={() => onChange(repartir(valeur))}
              disabled={total <= 0}
              className="btn btn-secondaire"
            >
              Répartir en parts égales
            </button>
          </div>

          <p className={`text-sm ${ecart === 0 ? "text-stone-500" : "text-red-700"}`}>
            {ecart === 0
              ? `Total des échéances : ${formaterMontant(somme / 100)}.`
              : ecart > 0
                ? `Il manque ${formaterMontant(ecart / 100)} pour atteindre le montant TTC.`
                : `Les échéances dépassent le montant TTC de ${formaterMontant(-ecart / 100)}.`}
          </p>
        </div>
      )}
    </div>
  );
}
