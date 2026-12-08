"use client";

import { useState } from "react";
import BoutonAction from "@/components/BoutonAction";
import { MODES_PAIEMENT, type ModePaiement } from "@/lib/recu";

type Props = {
  factureId: string;
  modeInitial: ModePaiement | null;
  emailClient: string | null;
  numeroRecu: string | null;
  envoyeLe: string | null;
};

// Reçu d'une facture payée : choix du mode de paiement, aperçu du PDF, puis envoi au client
export default function EnvoiRecu({ factureId, modeInitial, emailClient, numeroRecu, envoyeLe }: Props) {
  const [mode, setMode] = useState<ModePaiement>(modeInitial ?? "virement");

  return (
    <div className="carte p-5">
      <h2 className="font-titre text-lg font-semibold">Reçu de paiement</h2>

      <p className="mt-2 text-sm text-stone-600">
        {envoyeLe
          ? `Reçu ${numeroRecu ?? ""} envoyé le ${new Date(envoyeLe).toLocaleDateString("fr-FR")}.`
          : "Aucun reçu envoyé pour l’instant. Vérifiez l’aperçu, puis envoyez-le au client."}
      </p>

      <label htmlFor="mode-paiement" className="mt-4 block text-sm font-medium">
        Mode de paiement
      </label>
      <select
        id="mode-paiement"
        value={mode}
        onChange={(e) => setMode(e.target.value as ModePaiement)}
        className="champ mt-1 max-w-xs"
      >
        {Object.entries(MODES_PAIEMENT).map(([valeur, libelle]) => (
          <option key={valeur} value={valeur}>
            {libelle}
          </option>
        ))}
      </select>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <a
          href={`/api/factures/${factureId}/recu?mode=${mode}`}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-secondaire"
        >
          Aperçu du reçu (PDF)
        </a>

        {emailClient && (
          <BoutonAction
            url={`/api/factures/${factureId}/recu`}
            corps={{ mode_paiement: mode }}
            libelle={envoyeLe ? "Renvoyer le reçu" : "Envoyer le reçu"}
            libelleEnCours="Envoi…"
            confirmation={`Le reçu part tout de suite à ${emailClient}, avec le PDF en pièce jointe.`}
          />
        )}
      </div>

      {!emailClient && (
        <p className="mt-3 text-sm text-red-700">
          Ce client n’a pas d’adresse e-mail : ajoutez-la sur sa fiche pour lui envoyer le reçu.
        </p>
      )}
    </div>
  );
}
