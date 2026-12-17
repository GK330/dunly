"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

// Liaison du compte à une conversation Telegram, pour recevoir les notifications sur son téléphone
export default function TelegramParametres({ relie, disponible }: { relie: boolean; disponible: boolean }) {
  const router = useRouter();
  const [occupe, setOccupe] = useState(false);
  const [lien, setLien] = useState<string | null>(null);

  async function appeler(methode: "POST" | "DELETE") {
    setOccupe(true);

    try {
      const reponse = await fetch("/api/telegram/liaison", { method: methode });
      const donnees = await reponse.json().catch(() => ({}));

      if (!reponse.ok) {
        toast.error(donnees.erreur ?? "Une erreur est survenue.");
        return;
      }

      if (methode === "POST") {
        setLien(donnees.lien);
      } else {
        toast.success(donnees.message ?? "C’est fait.");
        router.refresh();
      }
    } catch {
      toast.error("Impossible de contacter le serveur.");
    } finally {
      setOccupe(false);
    }
  }

  return (
    <section className="carte p-5">
      <h2 className="font-titre text-lg font-semibold">Notifications Telegram</h2>
      <p className="mt-1 text-sm text-stone-600">
        {relie
          ? "Telegram est relié. Vous y recevez les réponses de vos clients, les relances à valider et un point chaque matin."
          : "Recevez sur votre téléphone les réponses de vos clients, les relances à valider et un point chaque matin."}
      </p>

      {!disponible ? (
        <p className="mt-3 alerte alerte-attente">Telegram n’est pas encore configuré sur ce site.</p>
      ) : relie ? (
        <div className="mt-3">
          <button type="button" disabled={occupe} onClick={() => appeler("DELETE")} className="btn btn-secondaire">
            {occupe ? "Patientez…" : "Délier Telegram"}
          </button>
        </div>
      ) : lien ? (
        <div className="mt-3 space-y-3">
          <p className="text-sm text-stone-600">
            Ouvrez Telegram, appuyez sur « Démarrer », puis revenez ici. Le lien est valable 30 minutes.
          </p>
          <div className="flex flex-wrap gap-3">
            <a href={lien} target="_blank" rel="noreferrer" className="btn btn-primaire">
              Ouvrir Telegram
            </a>
            <button type="button" onClick={() => router.refresh()} className="btn btn-secondaire">
              C’est fait
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3">
          <button type="button" disabled={occupe} onClick={() => appeler("POST")} className="btn btn-primaire">
            {occupe ? "Patientez…" : "Relier Telegram"}
          </button>
        </div>
      )}
    </section>
  );
}
