"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useFermerFenetre } from "@/components/FenetreMobile";
import { LIMITES } from "@/lib/facture";

type Props = {
  client?: { id: string; nom: string; email: string | null; telephone: string | null };
};

// Création d'un client, ou modification si un client est fourni
export default function FormulaireClient({ client }: Props) {
  const router = useRouter();
  const fermerFenetre = useFermerFenetre();
  const [nom, setNom] = useState(client?.nom ?? "");
  const [email, setEmail] = useState(client?.email ?? "");
  const [telephone, setTelephone] = useState(client?.telephone ?? "");
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [succes, setSucces] = useState("");

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    setChargement(true);
    setErreur("");
    setSucces("");

    try {
      const reponse = await fetch(client ? `/api/clients/${client.id}` : "/api/clients", {
        method: client ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nom, email, telephone }),
      });
      const donnees = await reponse.json();

      if (!reponse.ok) {
        setErreur(donnees.erreur ?? "Une erreur est survenue.");
        return;
      }

      if (client) {
        setSucces("Client enregistré.");
      } else {
        setNom("");
        setEmail("");
        setTelephone("");
        setSucces(`Client « ${donnees.nom} » ajouté.`);
      }
      fermerFenetre();
      router.refresh();
    } catch {
      setErreur("Impossible de contacter le serveur.");
    } finally {
      setChargement(false);
    }
  }

  return (
    <form onSubmit={envoyer} className="carte flex flex-col gap-3 p-5">
      <div>
        <label htmlFor="nom-client" className="block font-medium">
          Nom du client
        </label>
        <input
          id="nom-client"
          value={nom}
          onChange={(e) => setNom(e.target.value)}
          maxLength={LIMITES.nomMax}
          placeholder="Exemple : Boulangerie Martin"
          className="champ mt-1"
        />
      </div>

      <div>
        <label htmlFor="email-client" className="block font-medium">
          E-mail
        </label>
        <input
          id="email-client"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          maxLength={LIMITES.emailMax}
          placeholder="compta@exemple.com"
          className="champ mt-1"
        />
      </div>

      <div>
        <label htmlFor="telephone-client" className="block font-medium">
          Téléphone WhatsApp
        </label>
        <input
          id="telephone-client"
          type="tel"
          value={telephone}
          onChange={(e) => setTelephone(e.target.value)}
          maxLength={25}
          placeholder="+228 90 12 34 56"
          className="champ mt-1"
        />
        <p className="mt-1 text-sm text-stone-500">
          Avec l’indicatif du pays (+228 pour le Togo). Il faut un e-mail ou un téléphone pour
          relancer ce client.
        </p>
      </div>

      <button
        type="submit"
        disabled={chargement || nom.trim() === ""}
        className="btn btn-primaire"
      >
        {chargement ? "Enregistrement…" : client ? "Enregistrer" : "Ajouter le client"}
      </button>

      {erreur && (
        <p className="alerte alerte-erreur">{erreur}</p>
      )}
      {succes && (
        <p className="alerte alerte-succes">{succes}</p>
      )}
    </form>
  );
}
