import { estAdresseAutorisee } from "@/lib/acces";
import { estEmail, lireCorps } from "@/lib/validation";

// Avant d'envoyer un lien de connexion : l'adresse fait-elle partie des personnes invitées ?
// Le vrai contrôle reste celui du proxy, à chaque requête d'un compte connecté.
export async function POST(request: Request) {
  try {
    const corps = await lireCorps(request);
    const email = typeof corps.email === "string" ? corps.email.trim() : "";

    if (!estEmail(email)) {
      return Response.json({ erreur: "Saisissez une adresse e-mail valide." }, { status: 400 });
    }

    return Response.json({ autorise: estAdresseAutorisee(email) });
  } catch {
    return Response.json({ erreur: "Requête invalide." }, { status: 400 });
  }
}
