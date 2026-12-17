"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import DialogueConfirmation from "@/components/DialogueConfirmation";
import {
  CONSIGNE_MAX,
  NOMBRE_MAX_FICHIERS,
  SUJET_MAX,
  TAILLE_MAX_FICHIERS,
  TEXTE_MAX,
} from "@/lib/message-libre";
import { formaterTaille } from "@/lib/pieces-jointes";

export type DocumentAJoindre = { id: string; libelle: string };

type Props = {
  clientId: string;
  destinataire: string;
  texteInitial: string;
  // Factures qui ont un PDF et reçus déjà numérotés de ce client
  factures: DocumentAJoindre[];
  recus: DocumentAJoindre[];
  // Un RIB est enregistré dans les paramètres
  ribDisponible: boolean;
};

// Message libre à un client : objet, texte et pièces jointes au choix, avec un assistant de rédaction
export default function FormulaireMessage({
  clientId,
  destinataire,
  texteInitial,
  factures,
  recus,
  ribDisponible,
}: Props) {
  const router = useRouter();
  const champFichiers = useRef<HTMLInputElement>(null);
  const [sujet, setSujet] = useState("");
  const [texte, setTexte] = useState(texteInitial);
  const [facturesJointes, setFacturesJointes] = useState<string[]>([]);
  const [recusJoints, setRecusJoints] = useState<string[]>([]);
  const [fichiers, setFichiers] = useState<File[]>([]);
  const [envoi, setEnvoi] = useState(false);
  const [confirmationOuverte, setConfirmationOuverte] = useState(false);
  const fermerConfirmation = useCallback(() => setConfirmationOuverte(false), []);

  const [ribJoint, setRibJoint] = useState(false);

  // Assistant de rédaction
  const [consigne, setConsigne] = useState("");
  const [redaction, setRedaction] = useState(false);
  const [avertissement, setAvertissement] = useState<string | null>(null);
  // Ce qui était écrit avant la proposition de l'assistant, pour pouvoir y revenir
  const [avant, setAvant] = useState<{ sujet: string; texte: string } | null>(null);
  const texteModifie = texte.trim() !== texteInitial.trim() && texte.trim() !== "";

  const nombreJoints = facturesJointes.length + recusJoints.length + fichiers.length + (ribJoint ? 1 : 0);

  async function rediger(ameliorer: boolean) {
    setRedaction(true);

    try {
      const reponse = await fetch(`/api/clients/${clientId}/message/redaction`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ consigne, brouillon: ameliorer ? texte : "" }),
      });
      const donnees = await reponse.json().catch(() => ({}));

      if (!reponse.ok) {
        toast.error(donnees.erreur ?? "Une erreur est survenue.");
        return;
      }

      setAvant({ sujet, texte });
      // L'objet déjà écrit est gardé quand on demande seulement d'améliorer le texte
      if (!ameliorer || !sujet.trim()) setSujet(donnees.sujet ?? "");
      setTexte(donnees.texte ?? "");
      setAvertissement(donnees.avertissement ?? null);
      toast.success("Proposition prête : relisez-la avant d’envoyer.");
    } catch {
      toast.error("Impossible de contacter le serveur.");
    } finally {
      setRedaction(false);
    }
  }

  function annulerProposition() {
    if (!avant) return;
    setSujet(avant.sujet);
    setTexte(avant.texte);
    setAvant(null);
    setAvertissement(null);
  }

  function basculer(liste: string[], id: string): string[] {
    return liste.includes(id) ? liste.filter((element) => element !== id) : [...liste, id];
  }

  function ajouterFichiers(liste: FileList | null) {
    if (!liste) return;

    const tous = [...fichiers, ...Array.from(liste)];
    if (champFichiers.current) champFichiers.current.value = "";

    if (tous.length > NOMBRE_MAX_FICHIERS) {
      toast.error(`${NOMBRE_MAX_FICHIERS} fichiers au maximum.`);
      return;
    }
    if (tous.reduce((somme, fichier) => somme + fichier.size, 0) > TAILLE_MAX_FICHIERS) {
      toast.error("Les fichiers ajoutés dépassent 8 Mo au total.");
      return;
    }

    setFichiers(tous);
  }

  const resume = nombreJoints > 0 ? `avec ${nombreJoints} pièce(s) jointe(s)` : "sans pièce jointe";

  async function envoyer() {
    setConfirmationOuverte(false);
    setEnvoi(true);

    try {
      const corps = new FormData();
      corps.set("sujet", sujet);
      corps.set("texte", texte);
      facturesJointes.forEach((id) => corps.append("factures", id));
      recusJoints.forEach((id) => corps.append("recus", id));
      if (ribJoint) corps.set("rib", "oui");
      fichiers.forEach((fichier) => corps.append("fichiers", fichier));

      const reponse = await fetch(`/api/clients/${clientId}/message`, { method: "POST", body: corps });
      const donnees = await reponse.json().catch(() => ({}));

      if (!reponse.ok) {
        toast.error(donnees.erreur ?? "Une erreur est survenue.");
        return;
      }

      toast.success(donnees.message ?? "Message envoyé.");
      router.push(`/clients/${clientId}`);
    } catch {
      toast.error("Impossible de contacter le serveur.");
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setConfirmationOuverte(true);
      }}
      className="mt-6 grid items-start gap-8 md:grid-cols-[1fr_320px]"
    >
      <DialogueConfirmation
        ouvert={confirmationOuverte}
        titre="Envoyer ce message ?"
        message={`Il part tout de suite à ${destinataire}, ${resume}.`}
        libelleConfirmer="Envoyer"
        onConfirmer={envoyer}
        onAnnuler={fermerConfirmation}
      />
      <div className="carte flex flex-col gap-4 p-5">
        <div className="rounded-xl bg-abricot/60 p-4">
          <label htmlFor="message-consigne" className="block font-titre font-semibold">
            Assistant de rédaction
          </label>
          <p className="mt-1 text-sm text-brun">
            Dites en quelques mots ce que vous voulez lui écrire : l’assistant propose l’objet et le
            message. Il connaît le nom du client et ses factures.
          </p>
          <textarea
            id="message-consigne"
            value={consigne}
            onChange={(e) => setConsigne(e.target.value)}
            maxLength={CONSIGNE_MAX}
            rows={3}
            placeholder="Ex. : lui transmettre sa facture et son reçu, et lui dire que le second versement se règle avec M. Kanquaye"
            className="champ mt-2"
          />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={redaction || !consigne.trim()}
              onClick={() => rediger(false)}
              className="btn btn-primaire"
            >
              {redaction ? "Rédaction…" : "Rédiger le message"}
            </button>
            {texteModifie && (
              <button
                type="button"
                disabled={redaction}
                onClick={() => rediger(true)}
                className="btn btn-secondaire"
              >
                Améliorer mon texte
              </button>
            )}
            {avant && !redaction && (
              <button type="button" onClick={annulerProposition} className="text-sm underline">
                Revenir à mon texte
              </button>
            )}
          </div>
          {avertissement && <p className="alerte alerte-attente mt-3 text-sm">{avertissement}</p>}
        </div>

        <div>
          <label htmlFor="message-sujet" className="block text-sm font-medium">
            Objet
          </label>
          <input
            id="message-sujet"
            value={sujet}
            onChange={(e) => setSujet(e.target.value)}
            maxLength={SUJET_MAX}
            placeholder="KODE - vos documents pour votre boutique en ligne"
            className="champ mt-1"
            required
          />
        </div>

        <div>
          <label htmlFor="message-texte" className="block text-sm font-medium">
            Message
          </label>
          <textarea
            id="message-texte"
            value={texte}
            onChange={(e) => setTexte(e.target.value)}
            maxLength={TEXTE_MAX}
            rows={16}
            className="champ mt-1 leading-relaxed"
            required
          />
          <p className="mt-1 text-sm text-stone-500">
            Le message part tel que vous l’écrivez. Votre logo et vos coordonnées sont ajoutés en bas.
          </p>
        </div>
      </div>

      <aside className="flex flex-col gap-4">
        <section className="carte p-5">
          <h2 className="font-titre text-lg font-semibold">Pièces jointes</h2>

          {factures.length === 0 && recus.length === 0 && (
            <p className="mt-2 text-sm text-stone-600">
              Ce client n’a pas encore de facture en PDF ni de reçu envoyé.
            </p>
          )}

          {factures.length > 0 && (
            <fieldset className="mt-3">
              <legend className="text-sm font-medium">Factures</legend>
              {factures.map((facture) => (
                <label key={facture.id} className="mt-2 flex items-start gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={facturesJointes.includes(facture.id)}
                    onChange={() => setFacturesJointes((liste) => basculer(liste, facture.id))}
                    className="mt-0.5 size-4 accent-mandarine"
                  />
                  <span>{facture.libelle}</span>
                </label>
              ))}
            </fieldset>
          )}

          {recus.length > 0 && (
            <fieldset className="mt-4">
              <legend className="text-sm font-medium">Reçus de paiement</legend>
              {recus.map((recu) => (
                <label key={recu.id} className="mt-2 flex items-start gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={recusJoints.includes(recu.id)}
                    onChange={() => setRecusJoints((liste) => basculer(liste, recu.id))}
                    className="mt-0.5 size-4 accent-mandarine"
                  />
                  <span>{recu.libelle}</span>
                </label>
              ))}
            </fieldset>
          )}

          <label className="mt-4 flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              checked={ribJoint}
              disabled={!ribDisponible}
              onChange={(e) => setRibJoint(e.target.checked)}
              className="mt-0.5 size-4 accent-mandarine"
            />
            <span>
              Joindre mon RIB
              {!ribDisponible && (
                <span className="block text-stone-500">Déposez-le d’abord dans les paramètres.</span>
              )}
            </span>
          </label>

          {fichiers.length > 0 && (
            <ul className="mt-4 flex flex-col gap-2 text-sm">
              {fichiers.map((fichier, rang) => (
                <li
                  key={`${fichier.name}-${rang}`}
                  className="flex items-center justify-between gap-3 rounded-xl bg-papier px-3 py-2"
                >
                  <span className="min-w-0 truncate">
                    {fichier.name} <span className="text-stone-500">· {formaterTaille(fichier.size)}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setFichiers((liste) => liste.filter((_, autre) => autre !== rang))}
                    className="shrink-0 text-red-700 underline"
                  >
                    Retirer
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-4">
            <input
              ref={champFichiers}
              id="message-fichiers"
              type="file"
              multiple
              onChange={(e) => ajouterFichiers(e.target.files)}
              className="sr-only"
            />
            <label htmlFor="message-fichiers" className="btn btn-secondaire cursor-pointer">
              Ajouter un fichier
            </label>
            <p className="mt-2 text-sm text-stone-500">
              {NOMBRE_MAX_FICHIERS} fichiers au maximum, 8 Mo au total.
            </p>
          </div>
        </section>

        <button type="submit" disabled={envoi} className="btn btn-primaire">
          {envoi ? "Envoi…" : `Envoyer à ${destinataire}`}
        </button>
        <p className="text-sm text-stone-500">
          Le message part tout de suite, depuis la boîte de l’entreprise. Vous le retrouverez dans ses
          « Messages envoyés ».
        </p>
      </aside>
    </form>
  );
}
