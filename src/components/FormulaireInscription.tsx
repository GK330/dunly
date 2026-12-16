"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ApercuFacture from "@/components/ApercuFacture";
import CadreAcces from "@/components/CadreAcces";
import { creerClientNavigateur } from "@/lib/supabase/client";

const TAILLE_MAX_LOGO = 1024 * 1024;

export default function FormulaireInscription() {
  const router = useRouter();
  const [entreprise, setEntreprise] = useState("");
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [coordonnees, setCoordonnees] = useState("");
  const [logo, setLogo] = useState<File | null>(null);
  const [apercu, setApercu] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");

  function choisirLogo(fichier: File | undefined) {
    if (apercu) URL.revokeObjectURL(apercu);

    if (!fichier) {
      setLogo(null);
      setApercu(null);
      return;
    }
    if (fichier.size > TAILLE_MAX_LOGO) {
      setLogo(null);
      setApercu(null);
      setErreur("Le logo ne doit pas dépasser 1 Mo.");
      return;
    }

    setErreur("");
    setLogo(fichier);
    setApercu(URL.createObjectURL(fichier));
  }

  async function creerCompte(evenement: React.FormEvent) {
    evenement.preventDefault();
    if (!logo) {
      setErreur("Ajoutez le logo de votre entreprise.");
      return;
    }

    setEnvoi(true);
    setErreur("");

    const formulaire = new FormData();
    formulaire.set("entreprise", entreprise);
    formulaire.set("email", email);
    formulaire.set("motDePasse", motDePasse);
    formulaire.set("coordonnees", coordonnees);
    formulaire.set("logo", logo);

    try {
      const reponse = await fetch("/api/inscription", { method: "POST", body: formulaire });
      const resultat = await reponse.json().catch(() => ({}));

      if (!reponse.ok) {
        setErreur(resultat.erreur ?? "La création du compte a échoué. Réessayez dans quelques instants.");
        return;
      }

      const { error } = await creerClientNavigateur().auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password: motDePasse,
      });

      // Compte créé mais connexion refusée : la personne se connecte elle-même
      router.push(error ? "/connexion" : "/tableau-de-bord");
      router.refresh();
    } catch {
      setErreur("Impossible de contacter le serveur.");
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <CadreAcces panneau={<ApercuFacture entreprise={entreprise} coordonnees={coordonnees} logo={apercu} />}>
      <h1 className="font-titre text-3xl leading-tight font-bold tracking-tight text-cacao sm:text-4xl">
        Créez le compte de votre entreprise
      </h1>
      <p className="mt-2 text-brun">
        Trois minutes. Ces informations figurent ensuite sur vos devis, vos factures et vos e-mails.
      </p>

      <form onSubmit={creerCompte} className="mt-8 flex flex-col gap-8">
        <div role="group" aria-label="Votre entreprise" className="flex flex-col gap-5">
            <p aria-hidden className="flex items-center gap-3 font-mono text-xs tracking-[0.18em] text-brun uppercase">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-abricot font-semibold text-mandarine-fonce">1</span>
              Votre entreprise
            </p>

            <div>
              <label htmlFor="entreprise" className="block font-medium">
                Nom de l’entreprise
              </label>
              <input
                id="entreprise"
                required
                maxLength={100}
                value={entreprise}
                onChange={(evenement) => setEntreprise(evenement.target.value)}
                placeholder="Ex. Atelier Koffi"
                className="champ mt-1"
              />
            </div>

            <div>
              <label htmlFor="coordonnees" className="block font-medium">
                Coordonnées
              </label>
              <textarea
                id="coordonnees"
                required
                rows={4}
                maxLength={500}
                value={coordonnees}
                onChange={(evenement) => setCoordonnees(evenement.target.value)}
                placeholder={"Adresse\nTéléphone\nNuméro d’immatriculation"}
                className="champ mt-1"
              />
              <p className="mt-1 text-sm text-brun">
                Elles sont imprimées en haut de vos devis et de vos factures. Une information par ligne.
              </p>
            </div>

            <div>
              <span className="block font-medium">Logo</span>
              <div className="mt-2 flex items-center gap-4">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-grege bg-white">
                  {apercu ? (
                    // Aperçu d'un fichier local : next/image ne sait pas le servir
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={apercu} alt="Aperçu du logo" className="max-h-full max-w-full object-contain" />
                  ) : (
                    <span className="text-xs text-brun">Aucun</span>
                  )}
                </div>
                <div>
                  <input
                    id="logo"
                    type="file"
                    accept="image/jpeg,image/png"
                    onChange={(evenement) => choisirLogo(evenement.target.files?.[0])}
                    className="sr-only"
                  />
                  <label htmlFor="logo" className="btn btn-secondaire cursor-pointer">
                    {logo ? "Changer de logo" : "Choisir mon logo"}
                  </label>
                  <p className="mt-2 text-sm text-brun">Image JPG ou PNG, 1 Mo au maximum.</p>
                </div>
              </div>
            </div>
        </div>

        <div role="group" aria-label="Votre accès" className="flex flex-col gap-5 border-t border-grege pt-8">
            <p aria-hidden className="flex items-center gap-3 font-mono text-xs tracking-[0.18em] text-brun uppercase">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-abricot font-semibold text-mandarine-fonce">2</span>
              Votre accès
            </p>

            <div>
              <label htmlFor="email" className="block font-medium">
                Adresse e-mail de l’entreprise
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(evenement) => setEmail(evenement.target.value)}
                placeholder="contact@votre-entreprise.com"
                className="champ mt-1"
              />
              <p className="mt-1 text-sm text-brun">Elle sert d’identifiant pour vous connecter.</p>
            </div>

            <div>
              <label htmlFor="mot-de-passe" className="block font-medium">
                Mot de passe
              </label>
              <input
                id="mot-de-passe"
                type="password"
                required
                minLength={8}
                maxLength={72}
                autoComplete="new-password"
                value={motDePasse}
                onChange={(evenement) => setMotDePasse(evenement.target.value)}
                className="champ mt-1"
              />
              <p className="mt-1 text-sm text-brun">8 caractères au minimum.</p>
            </div>
        </div>

        {erreur && <p className="alerte alerte-erreur">{erreur}</p>}

        <button type="submit" disabled={envoi} className="btn btn-primaire py-3 text-base">
          {envoi ? "Création en cours…" : "Créer mon compte"}
        </button>
      </form>

      <p className="mt-6 text-sm text-brun">
        Déjà un compte ?{" "}
        <Link href="/connexion" className="lien">
          Se connecter
        </Link>
      </p>
    </CadreAcces>
  );
}
