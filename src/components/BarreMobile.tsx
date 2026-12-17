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
            className="carte fixed inset-x-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-50 mx-auto grid max-w-md grid-cols-2 gap-2 rounded-3xl p-3"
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
        className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-md"
      >
        <ul className="entete grid grid-cols-5 rounded-full px-2 py-1.5">
          {ONGLETS.map(({ href, libelle, Icone }) => {
            const actif = !ouvert && chemin.startsWith(href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  onClick={() => setOuvert(false)}
                  aria-current={actif ? "page" : undefined}
                  className={`relative flex flex-col items-center gap-0.5 rounded-full py-1.5 text-[0.7rem] font-medium ${
                    actif ? "bg-abricot/70 text-mandarine-fonce" : "text-brun"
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
              className={`relative flex w-full flex-col items-center gap-0.5 rounded-full py-1.5 text-[0.7rem] font-medium ${
                ouvert || dansAutres ? "bg-abricot/70 text-mandarine-fonce" : "text-brun"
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
