import Link from "next/link";
import FenetreMobile from "@/components/FenetreMobile";
import FormulaireClient from "@/components/FormulaireClient";
import type { Client } from "@/lib/facture";
import { creerClientServeur } from "@/lib/supabase/server";
import { formaterTelephone } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export default async function ListeClients() {
  const supabase = await creerClientServeur();
  const { data, error } = await supabase
    .from("clients")
    .select("id, nom, email, telephone, created_at")
    .order("nom");

  const clients = (data ?? []) as Client[];

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <h1 className="titre-page">Clients</h1>

      <div className="mt-6 grid gap-8 md:grid-cols-[1fr_320px]">
        <section>
          {error && <p className="text-red-700">Impossible de charger les clients.</p>}

          {!error && clients.length === 0 && (
            <p className="text-stone-600">Aucun client pour l’instant.</p>
          )}

          <ul className="flex flex-col gap-3">
            {clients.map((client) => (
              <li key={client.id}>
                <Link
                  href={`/clients/${client.id}`}
                  className="carte carte-lien block p-4"
                >
                  <p className="font-medium">{client.nom}</p>
                  <p className="text-sm text-stone-500">
                    {[client.email, client.telephone && formaterTelephone(client.telephone)]
                      .filter(Boolean)
                      .join(" · ") || "Ni e-mail ni téléphone : relances impossibles"}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <aside className="order-first md:order-none">
          <FenetreMobile titre="Nouveau client" bouton="Ajouter un client" classesBouton="btn btn-primaire w-full">
            <h2 className="mb-3 hidden font-titre text-lg font-semibold md:block">Nouveau client</h2>
            <FormulaireClient />
          </FenetreMobile>
        </aside>
      </div>
    </main>
  );
}
