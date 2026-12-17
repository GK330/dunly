"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import BoutonAction from "@/components/BoutonAction";
import Montant from "@/components/Montant";
import { formaterDate } from "@/lib/facture";
import type { Paiement } from "@/lib/paiements";
import { MODES_PAIEMENT, type ModePaiement } from "@/lib/recu";

type Props = {
  factureId: string;
  paiements: Paiement[];
  regle: number;
  reste: number;
  emailClient: string | null;
  aujourdhui: string;
};

// Paiements d'une facture : enregistrement d'un versement (total ou partiel),
// et pour chacun l'aperçu puis l'envoi de son reçu
export default function PaiementsFacture({ factureId, paiements, regle, reste, emailClient, aujourdhui }: Props) {
  const router = useRouter();
  const [montant, setMontant] = useState(String(reste));
  const [mode, setMode] = useState<ModePaiement>("virement");
  const [payeLe, setPayeLe] = useState(aujourdhui);
  const [chargement, setChargement] = useState(false);

  async function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    setChargement(true);

    try {
      const reponse = await fetch(`/api/factures/${factureId}/paiements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ montant, mode_paiement: mode, paye_le: payeLe }),
      });
      const donnees = await reponse.json().catch(() => ({}));

      if (!reponse.ok) {
        toast.error(donnees.erreur ?? "Une erreur est survenue.");
        return;
      }

      toast.success(donnees.message ?? "Paiement enregistré.");
      router.refresh();
    } catch {
      toast.error("Impossible de contacter le serveur.");
    } finally {
      setChargement(false);
    }
  }

  return (
    <div className="carte p-5">
      <h2 className="font-titre text-lg font-semibold">Paiements</h2>

      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
        <dt className="text-stone-500">Déjà réglé</dt>
        <dd>
          <Montant valeur={regle} />
        </dd>
        <dt className="text-stone-500">Reste à payer</dt>
        <dd className="font-medium">
          <Montant valeur={reste} />
        </dd>
      </dl>

      {paiements.length > 0 && (
        <ul className="mt-4 flex flex-col gap-3 text-sm">
          {paiements.map((paiement) => (
            <li key={paiement.id} className="rounded-xl bg-papier p-3">
              <p className="font-medium">
                <Montant valeur={Number(paiement.montant)} />
              </p>
              <p className="text-stone-600">
                Payé le {formaterDate(paiement.paye_le)} · {MODES_PAIEMENT[paiement.mode_paiement]}
              </p>
              <p className="text-stone-600">
                {paiement.recu_envoye_le
                  ? `Reçu ${paiement.recu_numero ?? ""} envoyé le ${new Date(paiement.recu_envoye_le).toLocaleDateString("fr-FR")}.`
                  : "Reçu pas encore envoyé."}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <a
                  href={`/api/paiements/${paiement.id}/recu`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondaire"
                >
                  Aperçu du reçu
                </a>
                {emailClient && (
                  <BoutonAction
                    url={`/api/paiements/${paiement.id}/recu`}
                    libelle={paiement.recu_envoye_le ? "Renvoyer le reçu" : "Envoyer le reçu"}
                    libelleEnCours="Envoi…"
                    confirmation={`Le reçu part tout de suite à ${emailClient}, avec le PDF en pièce jointe.`}
                  />
                )}
                <BoutonAction
                  url={`/api/factures/${factureId}/paiements`}
                  methode="DELETE"
                  corps={{ paiementId: paiement.id }}
                  libelle="Supprimer"
                  libelleEnCours="Suppression…"
                  confirmation="Ce paiement est supprimé : la facture redevient en attente pour le montant correspondant. Un reçu déjà envoyé n’est pas rappelé."
                  variante="danger"
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      {paiements.length > 0 && !emailClient && (
        <p className="mt-3 text-sm text-red-700">
          Ce client n’a pas d’adresse e-mail : ajoutez-la sur sa fiche pour lui envoyer ses reçus.
        </p>
      )}

      {reste > 0 && (
        <form onSubmit={enregistrer} className="mt-5 flex flex-col gap-3 border-t border-grege pt-4">
          <p className="font-medium">Enregistrer un paiement</p>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="paiement-montant" className="block text-sm">
                Montant (FCFA)
              </label>
              <input
                id="paiement-montant"
                inputMode="decimal"
                value={montant}
                onChange={(e) => setMontant(e.target.value)}
                className="champ mt-1"
                required
              />
            </div>
            <div>
              <label htmlFor="paiement-mode" className="block text-sm">
                Mode de paiement
              </label>
              <select
                id="paiement-mode"
                value={mode}
                onChange={(e) => setMode(e.target.value as ModePaiement)}
                className="champ mt-1"
              >
                {Object.entries(MODES_PAIEMENT).map(([valeur, libelle]) => (
                  <option key={valeur} value={valeur}>
                    {libelle}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="paiement-date" className="block text-sm">
                Date
              </label>
              <input
                id="paiement-date"
                type="date"
                value={payeLe}
                max={aujourdhui}
                onChange={(e) => setPayeLe(e.target.value)}
                className="champ mt-1"
                required
              />
            </div>
          </div>

          <p className="text-sm text-stone-500">
            Le montant proposé est le reste à payer : laissez-le pour un règlement complet, ou
            réduisez-le pour un acompte.
          </p>

          <button type="submit" disabled={chargement} className="btn btn-primaire self-start">
            {chargement ? "Enregistrement…" : "Enregistrer le paiement"}
          </button>
        </form>
      )}
    </div>
  );
}
