"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

// Dépôt du RIB de l'entreprise, joint aux rappels d'échéance et aux messages
export default function RibParametres({ nom }: { nom: string | null }) {
  const router = useRouter();
  const champ = useRef<HTMLInputElement>(null);
  const [occupe, setOccupe] = useState(false);

  async function appeler(methode: "POST" | "DELETE", fichier?: File) {
    setOccupe(true);

    try {
      let body: FormData | undefined;
      if (fichier) {
        body = new FormData();
        body.set("fichier", fichier);
      }

      const reponse = await fetch("/api/parametres/rib", { method: methode, body });
      const donnees = await reponse.json().catch(() => ({}));

      if (!reponse.ok) {
        toast.error(donnees.erreur ?? "Une erreur est survenue.");
        return;
      }

      toast.success(donnees.message ?? "C’est fait.");
      router.refresh();
    } catch {
      toast.error("Impossible de contacter le serveur.");
    } finally {
      setOccupe(false);
      if (champ.current) champ.current.value = "";
    }
  }

  return (
    <section className="carte p-5">
      <h2 className="font-titre text-lg font-semibold">RIB de l’entreprise</h2>
      <p className="mt-1 text-sm text-stone-600">
        {nom ? (
          <>
            Fichier enregistré : <span className="font-medium text-cacao">{nom}</span>. Il est joint aux
            rappels d’échéance.
          </>
        ) : (
          "Aucun RIB enregistré. Déposez-le pour qu’il soit joint aux rappels d’échéance."
        )}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <input
          ref={champ}
          id="fichier-rib"
          type="file"
          accept="application/pdf,image/jpeg,image/png"
          disabled={occupe}
          onChange={(e) => {
            const fichier = e.target.files?.[0];
            if (fichier) appeler("POST", fichier);
          }}
          className="sr-only"
        />
        <label htmlFor="fichier-rib" className={`btn btn-secondaire ${occupe ? "opacity-50" : "cursor-pointer"}`}>
          {occupe ? "Patientez…" : nom ? "Remplacer le RIB" : "Déposer mon RIB"}
        </label>
        {nom && (
          <button
            type="button"
            disabled={occupe}
            onClick={() => appeler("DELETE")}
            className="text-sm text-red-700 underline disabled:opacity-50"
          >
            Retirer
          </button>
        )}
      </div>
      <p className="mt-2 text-sm text-stone-500">PDF ou image (JPG, PNG), 5 Mo au maximum.</p>
    </section>
  );
}
