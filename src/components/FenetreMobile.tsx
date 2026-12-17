"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "@phosphor-icons/react";

const FermetureFenetre = createContext<(() => void) | null>(null);

// Pour un formulaire placé dans la fenêtre : la referme une fois l’enregistrement réussi
export function useFermerFenetre(): () => void {
  const fermer = useContext(FermetureFenetre);
  return fermer ?? (() => {});
}

// Contenu affiché en place sur ordinateur, et dans une fenêtre ouverte par un bouton sur téléphone
export default function FenetreMobile({
  titre,
  bouton,
  classesBouton = "btn btn-secondaire mt-5 w-full",
  children,
}: {
  titre: string;
  bouton: string;
  classesBouton?: string;
  children: React.ReactNode;
}) {
  const [ouvert, setOuvert] = useState(false);

  useEffect(() => {
    if (!ouvert) return;

    const fermerAuClavier = (evenement: KeyboardEvent) => {
      if (evenement.key === "Escape") setOuvert(false);
    };
    document.addEventListener("keydown", fermerAuClavier);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", fermerAuClavier);
      document.body.style.overflow = "";
    };
  }, [ouvert]);

  return (
    <>
      <div className="hidden md:block">{children}</div>

      <button
        type="button"
        onClick={() => setOuvert(true)}
        className={`${classesBouton} md:hidden`}
      >
        {bouton}
      </button>

      {ouvert &&
        createPortal(
          <div className="fixed inset-0 z-[60] flex items-end md:hidden">
            <button
              type="button"
              aria-label="Fermer"
              onClick={() => setOuvert(false)}
              className="absolute inset-0 bg-cacao/45"
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-label={titre}
              className="relative flex max-h-[88dvh] w-full flex-col rounded-t-3xl bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between gap-4 border-b border-grege px-5 py-4">
                <p className="font-titre text-lg font-semibold text-cacao">{titre}</p>
                <button
                  type="button"
                  onClick={() => setOuvert(false)}
                  aria-label="Fermer"
                  className="flex size-9 items-center justify-center rounded-full bg-papier text-cacao ring-1 ring-grege"
                >
                  <X weight="bold" className="size-4" aria-hidden />
                </button>
              </div>
              <div className="overflow-y-auto overscroll-contain px-5 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] [&>*:first-child]:mt-0 [&>*:first-child]:border-t-0 [&>*:first-child]:pt-0">
                <FermetureFenetre value={() => setOuvert(false)}>{children}</FermetureFenetre>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
