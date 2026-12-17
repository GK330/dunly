"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChatCircleText,
  DotsThreeOutline,
  FileText,
  GearSix,
  House,
  PaperPlaneTilt,
  Receipt,
  Users,
  Wallet,
} from "@phosphor-icons/react";

const ONGLETS = [
  { href: "/tableau-de-bord", libelle: "Accueil", Icone: House },
  { href: "/factures", libelle: "Factures", Icone: Receipt },
  { href: "/devis", libelle: "Devis", Icone: FileText },
  { href: "/clients", libelle: "Clients", Icone: Users },
];

const AUTRES = [
  { href: "/depenses", libelle: "Dépenses", Icone: Wallet },
  { href: "/relances", libelle: "Relances", Icone: PaperPlaneTilt },
  { href: "/reponses", libelle: "Réponses", Icone: ChatCircleText },
  { href: "/parametres", libelle: "Paramètres", Icone: GearSix },
];

// Navigation du téléphone : quatre onglets sous le pouce, le reste derrière « Plus »
export default function BarreMobile() {
  const chemin = usePathname();
  const [ouvert, setOuvert] = useState(false);
  const dansAutres = AUTRES.some((lien) => chemin.startsWith(lien.href));

  return (
    <div className="barre-mobile md:hidden">
      {ouvert && (
        <>
          <button
            type="button"
            aria-label="Fermer le menu"
            onClick={() => setOuvert(false)}
            className="fixed inset-0 z-40 bg-cacao/30"
          />
          <nav
            id="menu-plus"
            aria-label="Autres pages"
            className="carte fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-50 grid grid-cols-2 gap-2 p-3"
          >
            {AUTRES.map(({ href, libelle, Icone }) => {
              const actif = chemin.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setOuvert(false)}
                  aria-current={actif ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-xl px-4 py-3.5 font-medium ${
                    actif ? "bg-abricot text-mandarine-fonce" : "bg-papier text-cacao"
                  }`}
                >
                  <Icone weight="duotone" className="size-5 shrink-0" aria-hidden />
                  {libelle}
                </Link>
              );
            })}
          </nav>
        </>
      )}

      <nav
        aria-label="Navigation principale"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-grege bg-white/95 px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] backdrop-blur"
      >
        <ul className="mx-auto grid max-w-md grid-cols-5">
          {ONGLETS.map(({ href, libelle, Icone }) => {
            const actif = !ouvert && chemin.startsWith(href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  onClick={() => setOuvert(false)}
                  aria-current={actif ? "page" : undefined}
                  className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[0.7rem] font-medium ${
                    actif ? "text-mandarine-fonce" : "text-brun"
                  }`}
                >
                  <Icone weight={actif ? "fill" : "regular"} className="size-6" aria-hidden />
                  {libelle}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              aria-expanded={ouvert}
              aria-controls="menu-plus"
              onClick={() => setOuvert(!ouvert)}
              className={`flex w-full flex-col items-center gap-0.5 rounded-xl py-1.5 text-[0.7rem] font-medium ${
                ouvert || dansAutres ? "text-mandarine-fonce" : "text-brun"
              }`}
            >
              <DotsThreeOutline weight={ouvert || dansAutres ? "fill" : "regular"} className="size-6" aria-hidden />
              Plus
            </button>
          </li>
        </ul>
      </nav>
    </div>
  );
}
