"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { creerClientNavigateur } from "@/lib/supabase/client";

// Logo de l'entreprise et mot de passe du compte
export default function CompteParametres() {
  const champLogo = useRef<HTMLInputElement>(null);
  const [version, setVersion] = useState(0);
  const [occupe, setOccupe] = useState(false);
  const [motDePasse, setMotDePasse] = useState("");

  async function changerLogo(fichier: File) {
    setOccupe(true);

    try {
      const formulaire = new FormData();
      formulaire.set("fichier", fichier);

      const reponse = await fetch("/api/parametres/logo", { method: "POST", body: formulaire });
      const resultat = await reponse.json().catch(() => ({}));

      if (!reponse.ok) {
        toast.error(resultat.erreur ?? "Une erreur est survenue.");
        return;
      }

      toast.success(resultat.message ?? "Logo enregistré.");
      setVersion((precedente) => precedente + 1);
    } catch {
      toast.error("Impossible de contacter le serveur.");
    } finally {
      setOccupe(false);
      if (champLogo.current) champLogo.current.value = "";
    }
  }

  async function changerMotDePasse(evenement: React.FormEvent) {
    evenement.preventDefault();
    setOccupe(true);

    const { error } = await creerClientNavigateur().auth.updateUser({ password: motDePasse });

    setOccupe(false);

    if (error) {
      toast.error("Le mot de passe n’a pas pu être enregistré. Reconnectez-vous puis réessayez.");
      return;
    }

    setMotDePasse("");
    toast.success("Mot de passe enregistré.");
  }

  return (
    <section className="carte p-5">
      <h2 className="font-titre text-lg font-semibold">Logo et mot de passe</h2>

      <div className="mt-3 flex flex-wrap items-center gap-4">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-grege bg-white">
          {/* Image servie par une route protégée : next/image ne peut pas l'optimiser */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/parametres/logo?v=${version}`}
            alt="Logo de l’entreprise"
            className="max-h-full max-w-full object-contain"
          />
        </div>
        <div>
          <input
            ref={champLogo}
            id="fichier-logo"
            type="file"
            accept="image/jpeg,image/png"
            disabled={occupe}
            onChange={(evenement) => {
              const fichier = evenement.target.files?.[0];
              if (fichier) changerLogo(fichier);
            }}
            className="sr-only"
          />
          <label
            htmlFor="fichier-logo"
            className={`btn btn-secondaire ${occupe ? "opacity-50" : "cursor-pointer"}`}
          >
            Changer le logo
          </label>
          <p className="mt-2 text-sm text-stone-500">
            Imprimé sur vos devis et vos factures, et au bas de vos e-mails. JPG ou PNG, 1 Mo au maximum.
          </p>
        </div>
      </div>

      <form onSubmit={changerMotDePasse} className="mt-6 border-t border-grege pt-5">
        <label htmlFor="nouveau-mot-de-passe" className="block font-medium">
          Nouveau mot de passe
        </label>
        <div className="mt-1 flex flex-wrap gap-3">
          <input
            id="nouveau-mot-de-passe"
            type="password"
            required
            minLength={8}
            maxLength={72}
            autoComplete="new-password"
            value={motDePasse}
            onChange={(evenement) => setMotDePasse(evenement.target.value)}
            className="champ max-w-xs"
          />
          <button type="submit" disabled={occupe || motDePasse.length < 8} className="btn btn-secondaire">
            Enregistrer
          </button>
        </div>
        <p className="mt-2 text-sm text-stone-500">
          8 caractères au minimum. Il remplace le lien reçu par e-mail pour vous connecter.
        </p>
      </form>
    </section>
  );
}
