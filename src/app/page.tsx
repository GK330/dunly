import { redirect } from "next/navigation";

// Outil interne : pas de page vitrine, l'accueil mène au tableau de bord
// (le proxy renvoie vers /connexion si personne n'est connecté)
export default function Accueil() {
  redirect("/tableau-de-bord");
}
