"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { creerClientNavigateur } from "@/lib/supabase/client";

export default function FormulaireConnexion({ erreurLien }: { erreurLien: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [lienEnvoye, setLienEnvoye] = useState(false);
  const [erreur, setErreur] = useState(
    erreurLien ? "Ce lien de connexion est invalide ou a expiré. Demandez-en un nouveau." : ""
  );

  async function seConnecter(evenement: React.FormEvent) {
    evenement.preventDefault();
    setEnvoi(true);
    setErreur("");

    const { error } = await creerClientNavigateur().auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password: motDePasse,
    });

    setEnvoi(false);

    if (error) {
      setErreur("Adresse ou mot de passe incorrect.");
      return;
    }

    router.push("/tableau-de-bord");
    router.refresh();
  }

  // Secours pour un compte créé avant les mots de passe : un lien par e-mail, sans création de compte
  async function recevoirUnLien() {
    if (!email.trim()) {
      setErreur("Saisissez d’abord votre adresse e-mail.");
      return;
    }

    setEnvoi(true);
    setErreur("");

    const { error } = await creerClientNavigateur().auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
        shouldCreateUser: false,
      },
    });

    setEnvoi(false);

    if (error) {
      console.error(error);
      setErreur("L’envoi du lien a échoué. Patientez quelques minutes avant de réessayer.");
      return;
    }

    setLienEnvoye(true);
  }

  if (lienEnvoye) {
    return (
      <p className="mt-6 alerte alerte-succes">
        Si un compte existe pour <strong>{email}</strong>, un lien de connexion vient de lui être
        envoyé. Ouvrez-le dans ce même navigateur.
      </p>
    );
  }

  return (
    <form onSubmit={seConnecter} className="mt-6 flex flex-col gap-4">
      <div>
        <label htmlFor="email" className="block font-medium">
          Adresse e-mail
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
      </div>

      <div>
        <label htmlFor="mot-de-passe" className="block font-medium">
          Mot de passe
        </label>
        <input
          id="mot-de-passe"
          type="password"
          required
          autoComplete="current-password"
          value={motDePasse}
          onChange={(evenement) => setMotDePasse(evenement.target.value)}
          className="champ mt-1"
        />
      </div>

      <button type="submit" disabled={envoi || email === "" || motDePasse === ""} className="btn btn-primaire py-3 text-base">
        {envoi ? "Connexion…" : "Se connecter"}
      </button>

      {erreur && <p className="alerte alerte-erreur">{erreur}</p>}

      <button type="button" disabled={envoi} onClick={recevoirUnLien} className="lien self-start text-sm">
        Pas encore de mot de passe ? Recevoir un lien par e-mail
      </button>
    </form>
  );
}
