"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Trash } from "@phosphor-icons/react";
import { toast } from "sonner";
import EditeurEcheancier, { type TrancheSaisie } from "@/components/EditeurEcheancier";
import { ajouterJours, formaterMontant } from "@/lib/facture";
import { LIGNES_MAX, totalLigne, type TypeDocument } from "@/lib/lignes";
import { formaterEuros } from "@/lib/paiements";
import { analyserMontant } from "@/lib/validation";

type LigneSaisie = { cle: number; designation: string; quantite: string; prix_unitaire: string };

type Props = {
  type: TypeDocument;
  clients: { id: string; nom: string }[];
  // Client déjà choisi (arrivée depuis sa fiche)
  clientInitial?: string;
  aujourdhui: string;
  // Numéro qui sera attribué si le champ reste vide
  numeroPropose: string;
};

const TEXTES = {
  facture: {
    limite: "Échéance",
    creer: "Créer la facture",
    route: "/api/factures/creer",
    page: "/factures/",
    succes: "Facture créée.",
    delai: 30,
  },
  devis: {
    limite: "Valable jusqu’au",
    creer: "Créer le devis",
    route: "/api/devis",
    page: "/devis/",
    succes: "Devis créé.",
    delai: 30,
  },
};

// Montant d'une ligne en cours de saisie : 0 tant que la quantité ou le prix est illisible
function montantLigne(ligne: LigneSaisie): number {
  const quantite = analyserMontant(ligne.quantite);
  const prix_unitaire = analyserMontant(ligne.prix_unitaire);
  return quantite === null || prix_unitaire === null ? 0 : totalLigne({ quantite, prix_unitaire });
}

// Saisie d'une facture ou d'un devis : client, dates, lignes, total calculé en direct,
// aperçu du PDF avant de créer
export default function EditeurDocument({ type, clients, clientInitial, aujourdhui, numeroPropose }: Props) {
  const router = useRouter();
  const textes = TEXTES[type];

  const [clientId, setClientId] = useState(clientInitial ?? "");
  const [numero, setNumero] = useState("");
  const [objet, setObjet] = useState("");
  const [emisLe, setEmisLe] = useState(aujourdhui);
  const [limite, setLimite] = useState(ajouterJours(aujourdhui, textes.delai));
  const [lignes, setLignes] = useState<LigneSaisie[]>([
    { cle: 1, designation: "", quantite: "1", prix_unitaire: "" },
  ]);
  const [prochaineCle, setProchaineCle] = useState(2);
  // Facture payée en plusieurs fois (null : en une fois ; toujours null pour un devis)
  const [echeancier, setEcheancier] = useState<TrancheSaisie[] | null>(null);
  const [action, setAction] = useState<"apercu" | "creation" | null>(null);

  const total = lignes.reduce((somme, ligne) => somme + montantLigne(ligne), 0);
  const lignesCompletes = lignes.every(
    (ligne) => ligne.designation.trim() !== "" && montantLigne(ligne) > 0
  );
  const datesCompletes = echeancier
    ? echeancier.every((tranche) => tranche.date !== "" && tranche.montant.trim() !== "")
    : limite !== "";
  const pret = clientId !== "" && emisLe !== "" && datesCompletes && lignesCompletes && total > 0;

  function modifierLigne(cle: number, champ: keyof Omit<LigneSaisie, "cle">, valeur: string) {
    setLignes((precedentes) =>
      precedentes.map((ligne) => (ligne.cle === cle ? { ...ligne, [champ]: valeur } : ligne))
    );
  }

  function ajouterLigne() {
    setLignes((precedentes) => [
      ...precedentes,
      { cle: prochaineCle, designation: "", quantite: "1", prix_unitaire: "" },
    ]);
    setProchaineCle((cle) => cle + 1);
  }

  function corps() {
    return JSON.stringify({
      type,
      client_id: clientId,
      numero,
      objet,
      emis_le: emisLe,
      // Paiement en plusieurs fois : l'échéance est la première de l'échéancier
      limite: echeancier?.[0]?.date ?? limite,
      echeancier: echeancier ?? [],
      lignes: lignes.map(({ designation, quantite, prix_unitaire }) => ({
        designation,
        quantite,
        prix_unitaire,
      })),
    });
  }

  async function apercu() {
    setAction("apercu");
    // L'onglet est ouvert tout de suite, sinon le navigateur le bloque comme une fenêtre intempestive
    const onglet = window.open("", "_blank");

    try {
      const reponse = await fetch("/api/documents/apercu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: corps(),
      });

      if (!reponse.ok) {
        const donnees = await reponse.json().catch(() => ({}));
        onglet?.close();
        toast.error(donnees.erreur ?? "Aperçu impossible.");
        return;
      }

      const adresse = URL.createObjectURL(await reponse.blob());
      if (onglet) onglet.location.href = adresse;
      else window.location.href = adresse;
    } catch {
      onglet?.close();
      toast.error("Impossible de contacter le serveur.");
    } finally {
      setAction(null);
    }
  }

  async function creer(e: React.FormEvent) {
    e.preventDefault();
    setAction("creation");

    try {
      const reponse = await fetch(textes.route, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: corps(),
      });
      const donnees = await reponse.json().catch(() => ({}));

      if (!reponse.ok) {
        toast.error(donnees.erreur ?? "Une erreur est survenue.");
        setAction(null);
        return;
      }

      toast.success(textes.succes);
      router.push(`${textes.page}${donnees.id}`);
    } catch {
      toast.error("Impossible de contacter le serveur.");
      setAction(null);
    }
  }

  if (clients.length === 0) {
    return (
      <p className="alerte alerte-attente">
        Ajoutez d’abord un client dans la page{" "}
        <Link href="/clients" className="font-medium underline">
          Clients
        </Link>
        .
      </p>
    );
  }

  return (
    <form onSubmit={creer} className="flex flex-col gap-6">
      <section className="carte grid gap-4 p-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="doc-client" className="block font-medium">
            Client
          </label>
          <select
            id="doc-client"
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            className="champ mt-1"
            required
          >
            <option value="">Choisissez un client…</option>
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.nom}
              </option>
            ))}
          </select>
          <p className="mt-1 text-sm text-stone-500">
            Client absent de la liste ?{" "}
            <Link href="/clients" className="lien">
              Créez-le d’abord
            </Link>
            .
          </p>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="doc-objet" className="block font-medium">
            Objet <span className="font-normal text-stone-500">(facultatif)</span>
          </label>
          <input
            id="doc-objet"
            value={objet}
            onChange={(e) => setObjet(e.target.value)}
            maxLength={200}
            placeholder="Création du site vitrine"
            className="champ mt-1"
          />
        </div>

        <div>
          <label htmlFor="doc-emis" className="block font-medium">
            Date d’émission
          </label>
          <input
            id="doc-emis"
            type="date"
            value={emisLe}
            onChange={(e) => setEmisLe(e.target.value)}
            className="champ mt-1"
            required
          />
        </div>
        {!echeancier && (
          <div>
            <label htmlFor="doc-limite" className="block font-medium">
              {textes.limite}
            </label>
            <input
              id="doc-limite"
              type="date"
              value={limite}
              min={emisLe}
              onChange={(e) => setLimite(e.target.value)}
              className="champ mt-1"
              required
            />
          </div>
        )}

        <div>
          <label htmlFor="doc-numero" className="block font-medium">
            Numéro <span className="font-normal text-stone-500">(facultatif)</span>
          </label>
          <input
            id="doc-numero"
            value={numero}
            onChange={(e) => setNumero(e.target.value)}
            maxLength={50}
            placeholder={numeroPropose}
            className="champ mt-1"
          />
          <p className="mt-1 text-sm text-stone-500">
            Laissez vide : le numéro {numeroPropose} sera attribué.
          </p>
        </div>
      </section>

      <section className="carte p-5">
        <h2 className="font-titre text-lg font-semibold">Lignes</h2>

        <div className="mt-3 flex flex-col gap-4">
          {lignes.map((ligne, rang) => (
            <div
              key={ligne.cle}
              className="grid gap-3 border-b border-grege pb-4 last:border-0 last:pb-0 sm:grid-cols-[1fr_90px_150px_130px_auto] sm:items-end"
            >
              <div>
                <label htmlFor={`designation-${ligne.cle}`} className="block text-sm font-medium">
                  Désignation
                </label>
                <input
                  id={`designation-${ligne.cle}`}
                  value={ligne.designation}
                  onChange={(e) => modifierLigne(ligne.cle, "designation", e.target.value)}
                  maxLength={200}
                  placeholder="Montage vidéo, maquette, maintenance…"
                  className="champ mt-1"
                />
              </div>
              <div>
                <label htmlFor={`quantite-${ligne.cle}`} className="block text-sm font-medium">
                  Quantité
                </label>
                <input
                  id={`quantite-${ligne.cle}`}
                  inputMode="decimal"
                  value={ligne.quantite}
                  onChange={(e) => modifierLigne(ligne.cle, "quantite", e.target.value)}
                  className="champ mt-1"
                />
              </div>
              <div>
                <label htmlFor={`prix-${ligne.cle}`} className="block text-sm font-medium">
                  Prix unitaire (FCFA)
                </label>
                <input
                  id={`prix-${ligne.cle}`}
                  inputMode="decimal"
                  value={ligne.prix_unitaire}
                  onChange={(e) => modifierLigne(ligne.cle, "prix_unitaire", e.target.value)}
                  placeholder="150 000"
                  className="champ mt-1"
                />
              </div>
              <div className="sm:text-right">
                <p className="text-sm font-medium">Total</p>
                <p className="mt-1 py-2 font-mono">{formaterMontant(montantLigne(ligne))}</p>
              </div>
              <button
                type="button"
                onClick={() => setLignes((precedentes) => precedentes.filter((l) => l.cle !== ligne.cle))}
                disabled={lignes.length === 1}
                aria-label={`Supprimer la ligne ${rang + 1}`}
                title="Supprimer la ligne"
                className="btn btn-secondaire self-end px-3 disabled:opacity-40"
              >
                <Trash className="size-4" aria-hidden />
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={ajouterLigne}
          disabled={lignes.length >= LIGNES_MAX}
          className="btn btn-secondaire mt-4"
        >
          <Plus className="size-4" aria-hidden /> Ajouter une ligne
        </button>
      </section>

      {type === "facture" && (
        <section className="carte p-5">
          <h2 className="font-titre text-lg font-semibold">Paiement</h2>
          <p className="mt-1 text-sm text-stone-500">
            Le client paie en plusieurs fois ? Indiquez chaque échéance : elles figurent sur le PDF,
            et le rappel comme les relances suivent l’échéance en cours.
          </p>
          <div className="mt-3">
            <EditeurEcheancier
              valeur={echeancier}
              onChange={setEcheancier}
              montantTotal={total}
              premiereDate={limite}
              prefixe="document-echeancier"
            />
          </div>
        </section>
      )}

      {/* Total et actions : toujours visibles en bas de l'écran pendant la saisie */}
      <section className="carte sticky bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-10 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 p-3 shadow-lg md:bottom-3 md:gap-4 md:p-5">
        <div className="flex items-baseline gap-2 md:block">
          <p className="text-sm text-brun">Total</p>
          <p className="font-titre text-xl font-bold tracking-tight text-cacao md:text-3xl">{formaterMontant(total)}</p>
          <p className="text-sm text-stone-500">{formaterEuros(total)}</p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 md:w-auto">
          {!pret && (
            <p className="hidden w-full text-sm text-stone-500 sm:block sm:w-auto">
              Choisissez un client et complétez chaque ligne.
            </p>
          )}
          <button
            type="button"
            onClick={apercu}
            disabled={!pret || action !== null}
            className="btn btn-secondaire flex-1 md:flex-none"
          >
            {action === "apercu" ? "Préparation…" : "Aperçu du PDF"}
          </button>
          <button type="submit" disabled={!pret || action !== null} className="btn btn-primaire flex-1 md:flex-none">
            {action === "creation" ? "Création…" : textes.creer}
          </button>
        </div>
      </section>
    </form>
  );
}
