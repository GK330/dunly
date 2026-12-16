"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  BUCKET_PIECES_JOINTES,
  formaterTaille,
  NOMBRE_MAX_PIECES,
  TAILLE_MAX_PIECE,
  type PieceJointeEnregistree,
} from "@/lib/pieces-jointes";
import { creerClientNavigateur } from "@/lib/supabase/client";

type Props = {
  relanceId: string;
  pieces: PieceJointeEnregistree[];
  // null : la facture n'a pas de PDF d'origine (saisie à la main)
  joindreFacture: boolean | null;
  modifiable: boolean;
};

// Documents joints à l'e-mail de relance : la facture d'origine et les fichiers ajoutés
export default function PiecesJointesRelance({ relanceId, pieces, joindreFacture, modifiable }: Props) {
  const router = useRouter();
  const champ = useRef<HTMLInputElement>(null);
  const [occupe, setOccupe] = useState(false);
  const url = `/api/relances/${relanceId}/pieces-jointes`;

  async function appeler(methode: string, corps: Record<string, unknown>): Promise<boolean> {
    const reponse = await fetch(url, {
      method: methode,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corps),
    });

    if (!reponse.ok) {
      const donnees = await reponse.json().catch(() => ({}));
      toast.error(donnees.erreur ?? "Une erreur est survenue.");
      return false;
    }

    return true;
  }

  async function ajouter(fichiers: FileList | null) {
    if (!fichiers || fichiers.length === 0) return;
    setOccupe(true);

    try {
      const supabase = creerClientNavigateur();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        toast.error("Votre session a expiré. Reconnectez-vous.");
        return;
      }

      let ajoutes = 0;
      for (const fichier of Array.from(fichiers)) {
        if (fichier.size > TAILLE_MAX_PIECE) {
          toast.error(`« ${fichier.name} » dépasse 10 Mo.`);
          continue;
        }

        // Dépôt dans le dossier privé de l'utilisateur, puis enregistrement par le serveur
        const chemin = `${user.id}/${relanceId}/${crypto.randomUUID()}`;
        const { error } = await supabase.storage
          .from(BUCKET_PIECES_JOINTES)
          .upload(chemin, fichier, { contentType: fichier.type || "application/octet-stream" });

        if (error) {
          console.error(error);
          toast.error(`L’envoi de « ${fichier.name} » a échoué.`);
          continue;
        }

        const enregistre = await appeler("POST", {
          chemin,
          nom: fichier.name,
          type: fichier.type,
          taille: fichier.size,
        });
        if (enregistre) ajoutes++;
      }

      if (ajoutes > 0) {
        toast.success(ajoutes > 1 ? `${ajoutes} documents joints.` : "Document joint.");
        router.refresh();
      }
    } catch {
      toast.error("Impossible de contacter le serveur.");
    } finally {
      setOccupe(false);
      if (champ.current) champ.current.value = "";
    }
  }

  async function executer(methode: string, corps: Record<string, unknown>, succes: string) {
    setOccupe(true);
    try {
      if (await appeler(methode, corps)) {
        toast.success(succes);
        router.refresh();
      }
    } catch {
      toast.error("Impossible de contacter le serveur.");
    } finally {
      setOccupe(false);
    }
  }

  const rienAJoindre = pieces.length === 0 && !joindreFacture;

  return (
    <section className="mt-6 max-w-2xl carte p-5">
      <h2 className="font-titre text-lg font-semibold">Pièces jointes</h2>

      {joindreFacture !== null && (
        <label className="mt-3 flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            checked={joindreFacture}
            disabled={!modifiable || occupe}
            onChange={(e) =>
              executer(
                "PATCH",
                { joindre_facture: e.target.checked },
                e.target.checked ? "La facture sera jointe." : "La facture ne sera pas jointe."
              )
            }
            className="mt-0.5 size-4 accent-mandarine"
          />
          <span>Joindre la facture d’origine (PDF)</span>
        </label>
      )}

      {rienAJoindre ? (
        <p className="mt-3 text-sm text-stone-600">Aucun document joint à cette relance.</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2 text-sm">
          {pieces.map((piece) => (
            <li key={piece.id} className="flex items-center justify-between gap-3 rounded-xl bg-papier px-3 py-2">
              <span className="min-w-0 truncate">
                {piece.nom} <span className="text-stone-500">· {formaterTaille(piece.taille)}</span>
              </span>
              {modifiable && (
                <button
                  type="button"
                  disabled={occupe}
                  onClick={() => executer("DELETE", { pieceId: piece.id }, "Document retiré.")}
                  className="shrink-0 text-red-700 underline disabled:opacity-50"
                >
                  Retirer
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {modifiable && pieces.length < NOMBRE_MAX_PIECES && (
        <div className="mt-4">
          <input
            ref={champ}
            id="ajout-pieces"
            type="file"
            multiple
            disabled={occupe}
            onChange={(e) => ajouter(e.target.files)}
            className="sr-only"
          />
          <label htmlFor="ajout-pieces" className={`btn btn-secondaire ${occupe ? "opacity-50" : "cursor-pointer"}`}>
            {occupe ? "Patientez…" : "Ajouter un document"}
          </label>
          <p className="mt-2 text-sm text-stone-500">
            {NOMBRE_MAX_PIECES} documents au maximum, 10 Mo chacun (PDF, image, Word, Excel…).
          </p>
        </div>
      )}
    </section>
  );
}
