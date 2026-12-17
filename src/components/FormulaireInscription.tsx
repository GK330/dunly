"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import ApercuFacture from "@/components/ApercuFacture";
import CadreAcces from "@/components/CadreAcces";
import { creerClientNavigateur } from "@/lib/supabase/client";

const TAILLE_MAX_LOGO = 1024 * 1024;

const ETAPES = ["Entreprise", "Logo", "Accès"];
const DERNIERE_ETAPE = ETAPES.length - 1;
const TITRES = ["Votre entreprise", "Votre logo", "Vos identifiants"];
const AIDES = [
  "Imprimé en haut de vos devis et de vos factures.",
  "Il figure sur vos documents et vos e-mails. Modifiable plus tard.",
  "L’adresse e-mail sert d’identifiant de connexion.",
];

export default function FormulaireInscription() {
  const router = useRouter();
  const [entreprise, setEntreprise] = useState("");
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [code, setCode] = useState("");
  const [adresse, setAdresse] = useState("");
  const [telephone, setTelephone] = useState("");
  const [immatriculation, setImmatriculation] = useState("");
  // Une information par ligne, comme elles sont imprimées en haut des documents
  const coordonnees = [adresse, telephone, immatriculation]
    .map((valeur) => valeur.trim())
    .filter(Boolean)
    .join("\n");
  const [logo, setLogo] = useState<File | null>(null);
  const [apercu, setApercu] = useState<string | null>(null);
  const [etape, setEtape] = useState(0);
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

  function revenir() {
    setErreur("");
    setEtape(etape - 1);
  }

  // Le navigateur a déjà contrôlé les champs de l’étape affichée avant d’arriver ici
  async function validerEtape(evenement: React.FormEvent) {
    evenement.preventDefault();
    if (etape === 1 && !logo) {
      setErreur("Ajoutez le logo de votre entreprise.");
      return;
    }
    if (etape < DERNIERE_ETAPE) {
      setErreur("");
      setEtape(etape + 1);
      return;
    }
    if (!logo) return;

    setEnvoi(true);
    setErreur("");

    const formulaire = new FormData();
    formulaire.set("entreprise", entreprise);
    formulaire.set("email", email);
    formulaire.set("motDePasse", motDePasse);
    formulaire.set("code", code);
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
    <CadreAcces
      panneau={<ApercuFacture entreprise={entreprise} coordonnees={coordonnees} logo={apercu} />}
      question="Déjà un compte ?"
      lien={{ href: "/connexion", texte: "Se connecter" }}
    >
      <ol aria-label="Étapes de l’inscription" className="flex gap-2">
        {ETAPES.map((nom, rang) => (
          <li key={nom} aria-current={rang === etape ? "step" : undefined} className="flex-1">
            <span className={`block h-1.5 rounded-full transition-colors ${rang <= etape ? "bg-mandarine" : "bg-grege"}`} />
            <span
              className={`mt-2 block font-mono text-[0.65rem] tracking-[0.14em] uppercase ${
                rang === etape ? "font-semibold text-cacao" : "text-brun"
              }`}
            >
              {rang + 1}. {nom}
            </span>
          </li>
        ))}
      </ol>

      <h1 className="mt-6 font-titre text-3xl leading-tight font-bold tracking-tight text-cacao">
        {TITRES[etape]}
      </h1>
      <p className="mt-1 text-brun">{AIDES[etape]}</p>

      <form onSubmit={validerEtape} className="mt-5 flex flex-col gap-4">
        {etape === 0 && (
          <>
            <div>
              <label htmlFor="entreprise" className="block font-medium">
                Nom de l’entreprise
              </label>
              <input
                id="entreprise"
                required
                autoFocus
                maxLength={100}
                value={entreprise}
                onChange={(evenement) => setEntreprise(evenement.target.value)}
                placeholder="Ex. Atelier Koffi"
                className="champ mt-1"
              />
            </div>

            <div>
              <label htmlFor="adresse" className="block font-medium">
                Adresse
              </label>
              <input
                id="adresse"
                required
                maxLength={200}
                autoComplete="street-address"
                value={adresse}
                onChange={(evenement) => setAdresse(evenement.target.value)}
                placeholder="Ex. 12 rue du Commerce, Lomé"
                className="champ mt-1"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="telephone" className="block font-medium">
                  Téléphone
                </label>
                <input
                  id="telephone"
                  type="tel"
                  required
                  maxLength={40}
                  autoComplete="tel"
                  value={telephone}
                  onChange={(evenement) => setTelephone(evenement.target.value)}
                  placeholder="+228 90 00 00 00"
                  className="champ mt-1"
                />
              </div>
              <div>
                <label htmlFor="immatriculation" className="block font-medium">
                  Immatriculation
                </label>
                <input
                  id="immatriculation"
                  maxLength={100}
                  value={immatriculation}
                  onChange={(evenement) => setImmatriculation(evenement.target.value)}
                  placeholder="RCCM, SIRET… (facultatif)"
                  className="champ mt-1"
                />
              </div>
            </div>
          </>
        )}

        {etape === 1 && (
          <div className="flex items-center gap-5 rounded-2xl border border-dashed border-cacao/25 bg-white p-5">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-grege bg-papier">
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
        )}

        {etape === 2 && (
          <>
            <div>
              <label htmlFor="email" className="block font-medium">
                Adresse e-mail de l’entreprise
              </label>
              <input
                id="email"
                type="email"
                required
                autoFocus
                autoComplete="email"
                value={email}
                onChange={(evenement) => setEmail(evenement.target.value)}
                placeholder="contact@votre-entreprise.com"
                className="champ mt-1"
              />
            </div>

            <div>
              <label htmlFor="mot-de-passe" className="block font-medium">
                Mot de passe <span className="text-sm font-normal text-brun">· 8 caractères au minimum</span>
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
            </div>

            <div>
              <label htmlFor="code" className="block font-medium">
                Code d’invitation
              </label>
              <input
                id="code"
                maxLength={100}
                autoComplete="off"
                value={code}
                onChange={(evenement) => setCode(evenement.target.value)}
                placeholder="Reçu avec votre invitation"
                className="champ mt-1"
              />
            </div>
          </>
        )}

        {erreur && <p className="alerte alerte-erreur">{erreur}</p>}

        <div className="mt-2 flex gap-3">
          {etape > 0 && (
            <button type="button" disabled={envoi} onClick={revenir} className="btn btn-secondaire py-3 text-base">
              Retour
            </button>
          )}
          <button type="submit" disabled={envoi} className="btn btn-primaire flex-1 py-3 text-base">
            {etape < DERNIERE_ETAPE ? "Continuer" : envoi ? "Création en cours…" : "Créer mon compte"}
          </button>
        </div>
      </form>
    </CadreAcces>
  );
}
