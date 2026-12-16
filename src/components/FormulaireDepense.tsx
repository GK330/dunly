"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  CATEGORIES_DEPENSE,
  DEVISES_SAISIE,
  type CategorieDepense,
  type DeviseSaisie,
} from "@/lib/depenses";

// Enregistrement d'une dépense de l'entreprise ou d'un versement personnel
export default function FormulaireDepense({ aujourdhui }: { aujourdhui: string }) {
  const router = useRouter();
  const [libelle, setLibelle] = useState("");
  const [categorie, setCategorie] = useState<CategorieDepense>("prestataire");
  const [montant, setMontant] = useState("");
  const [devise, setDevise] = useState<DeviseSaisie>("fcfa");
  const [payeeLe, setPayeeLe] = useState(aujourdhui);
  const [chargement, setChargement] = useState(false);

  async function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    setChargement(true);

    try {
      const reponse = await fetch("/api/depenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ libelle, categorie, montant, devise, payee_le: payeeLe }),
      });
      const donnees = await reponse.json().catch(() => ({}));

      if (!reponse.ok) {
        toast.error(donnees.erreur ?? "Une erreur est survenue.");
        return;
      }

      toast.success(categorie === "versement" ? "Versement enregistré." : "Dépense enregistrée.");
      setLibelle("");
      setMontant("");
      router.refresh();
    } catch {
      toast.error("Impossible de contacter le serveur.");
    } finally {
      setChargement(false);
    }
  }

  return (
    <form onSubmit={enregistrer} className="carte flex flex-col gap-4 p-5">
      <h2 className="font-titre text-lg font-semibold">Ajouter</h2>

      <div>
        <label htmlFor="depense-categorie" className="block text-sm font-medium">
          Type
        </label>
        <select
          id="depense-categorie"
          value={categorie}
          onChange={(e) => setCategorie(e.target.value as CategorieDepense)}
          className="champ mt-1"
        >
          {Object.entries(CATEGORIES_DEPENSE).map(([valeur, nom]) => (
            <option key={valeur} value={valeur}>
              {nom}
            </option>
          ))}
        </select>
        {categorie === "versement" && (
          <p className="mt-1 text-sm text-stone-500">
            Ce que vous vous versez : ce n’est pas compté dans les dépenses de l’entreprise.
          </p>
        )}
      </div>

      <div>
        <label htmlFor="depense-libelle" className="block text-sm font-medium">
          Libellé
        </label>
        <input
          id="depense-libelle"
          value={libelle}
          onChange={(e) => setLibelle(e.target.value)}
          maxLength={150}
          placeholder={categorie === "versement" ? "Versement de décembre" : "Montage vidéo, nom de domaine…"}
          className="champ mt-1"
          required
        />
      </div>

      <div className="grid grid-cols-[1fr_auto] gap-3">
        <div>
          <label htmlFor="depense-montant" className="block text-sm font-medium">
            Montant
          </label>
          <input
            id="depense-montant"
            inputMode="decimal"
            value={montant}
            onChange={(e) => setMontant(e.target.value)}
            className="champ mt-1"
            required
          />
        </div>
        <div>
          <label htmlFor="depense-devise" className="block text-sm font-medium">
            Devise
          </label>
          <select
            id="depense-devise"
            value={devise}
            onChange={(e) => setDevise(e.target.value as DeviseSaisie)}
            className="champ mt-1"
          >
            {Object.entries(DEVISES_SAISIE).map(([valeur, nom]) => (
              <option key={valeur} value={valeur}>
                {nom}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="depense-date" className="block text-sm font-medium">
          Date
        </label>
        <input
          id="depense-date"
          type="date"
          value={payeeLe}
          max={aujourdhui}
          onChange={(e) => setPayeeLe(e.target.value)}
          className="champ mt-1"
          required
        />
      </div>

      <button type="submit" disabled={chargement} className="btn btn-primaire self-start">
        {chargement ? "Enregistrement…" : "Enregistrer"}
      </button>
    </form>
  );
}
