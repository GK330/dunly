"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

type Props = {
  parametres: {
    nom_affiche: string;
    signature: string;
    coordonnees: string;
    mentions_facture: string;
    taux_cotisations: number;
    validation_relances: boolean;
    rappel_veille: boolean;
    rib_nom: string | null;
  };
};

export default function FormulaireParametres({ parametres }: Props) {
  const router = useRouter();
  const [nomAffiche, setNomAffiche] = useState(parametres.nom_affiche);
  const [signature, setSignature] = useState(parametres.signature);
  const [coordonnees, setCoordonnees] = useState(parametres.coordonnees);
  const [mentions, setMentions] = useState(parametres.mentions_facture);
  const [taux, setTaux] = useState(
    String(Math.round(parametres.taux_cotisations * 10000) / 100).replace(".", ",")
  );
  const [validationRelances, setValidationRelances] = useState(parametres.validation_relances);
  const [rappelVeille, setRappelVeille] = useState(parametres.rappel_veille);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState("");

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    setChargement(true);
    setErreur("");

    try {
      const reponse = await fetch("/api/parametres", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nom_affiche: nomAffiche,
          signature,
          coordonnees,
          mentions_facture: mentions,
          taux_cotisations: taux,
          validation_relances: validationRelances,
          rappel_veille: rappelVeille,
        }),
      });
      const donnees = await reponse.json();

      if (!reponse.ok) {
        setErreur(donnees.erreur ?? "Une erreur est survenue.");
        return;
      }

      toast.success("Paramètres enregistrés.");
      router.refresh();
    } catch {
      setErreur("Impossible de contacter le serveur.");
    } finally {
      setChargement(false);
    }
  }

  return (
    <form onSubmit={envoyer} className="carte flex flex-col gap-4 p-5">
      <div>
        <label htmlFor="nom-affiche" className="block font-medium">
          Votre nom ou celui de votre activité
        </label>
        <input
          id="nom-affiche"
          value={nomAffiche}
          onChange={(e) => setNomAffiche(e.target.value)}
          maxLength={100}
          placeholder="KODE Dev"
          className="champ mt-1"
        />
      </div>

      <div>
        <label htmlFor="signature" className="block font-medium">
          Signature des relances
        </label>
        <textarea
          id="signature"
          value={signature}
          onChange={(e) => setSignature(e.target.value)}
          maxLength={500}
          placeholder={"Cordialement,\nKODE Dev\n+228 90 00 00 00"}
          className="champ mt-1 h-28"
        />
      </div>

      <div>
        <label htmlFor="coordonnees" className="block font-medium">
          Coordonnées de l’entreprise
        </label>
        <textarea
          id="coordonnees"
          value={coordonnees}
          onChange={(e) => setCoordonnees(e.target.value)}
          maxLength={500}
          placeholder={"Adresse\nLomé, Togo\nTél. +228 90 00 00 00\nNIF / RCCM"}
          className="champ mt-1 h-28"
        />
        <p className="mt-1 text-sm text-stone-500">
          Affichées sur les factures, les devis, les reçus et au bas des e-mails.
        </p>
      </div>

      <div>
        <label htmlFor="mentions" className="block font-medium">
          Modalités de paiement
        </label>
        <textarea
          id="mentions"
          value={mentions}
          onChange={(e) => setMentions(e.target.value)}
          maxLength={600}
          placeholder={"Paiement par Mobile Money au +228 90 00 00 00\nou par virement : IBAN …\nAcompte de 50 % à la commande"}
          className="champ mt-1 h-28"
        />
        <p className="mt-1 text-sm text-stone-500">
          Imprimées au bas des factures et des devis créés dans l’application : comment vous
          payer, et vos mentions éventuelles.
        </p>
      </div>

      <div>
        <label htmlFor="taux" className="block font-medium">
          Part à mettre de côté (%)
        </label>
        <input
          id="taux"
          inputMode="decimal"
          value={taux}
          onChange={(e) => setTaux(e.target.value)}
          className="champ mt-1 w-40"
        />
        <p className="mt-1 text-sm text-stone-500">
          Part de chaque encaissement à garder dans l’entreprise (impôts, charges, trésorerie). Mettez 0 si
          vous ne voulez pas de ce calcul sur le tableau de bord.
        </p>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="font-medium">Relances</legend>
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={validationRelances}
            onChange={(e) => setValidationRelances(e.target.checked)}
            className="mt-1 size-4 accent-mandarine"
          />
          <span>
            Valider chaque relance avant son envoi
            <span className="block text-sm text-stone-500">
              Activé : rien ne part sans votre validation. Désactivé : la relance part
              automatiquement le jour prévu, après l’e-mail qui vous prévient.
            </span>
          </span>
        </label>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="font-medium">Rappel avant l’échéance</legend>
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={rappelVeille}
            onChange={(e) => setRappelVeille(e.target.checked)}
            className="mt-1 size-4 accent-mandarine"
          />
          <span>
            Envoyer un rappel au client la veille de l’échéance
            <span className="block text-sm text-stone-500">
              Le client reçoit un e-mail avec la facture{parametres.rib_nom ? " et votre RIB" : ""}, sans
              validation de votre part. Le rappel part quand vous ouvrez l’application ce jour-là.
              {!parametres.rib_nom && " Déposez votre RIB plus bas pour qu’il soit joint."}
            </span>
          </span>
        </label>
      </fieldset>

      <button
        type="submit"
        disabled={chargement}
        className="btn btn-primaire"
      >
        {chargement ? "Enregistrement…" : "Enregistrer"}
      </button>

      {erreur && (
        <p className="alerte alerte-erreur">{erreur}</p>
      )}
    </form>
  );
}
