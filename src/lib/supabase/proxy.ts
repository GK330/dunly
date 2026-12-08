import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Les routes /api vérifient elles-mêmes la session (ou leur secret, pour le webhook et la tournée)
const CHEMINS_PUBLICS = ["/connexion", "/auth", "/api"];

// Outil interne : seules les adresses listées dans EMAILS_AUTORISES (séparées par des virgules)
// peuvent l'utiliser. Sans cette variable, tout compte connecté est accepté.
function estAdresseAutorisee(email: string | undefined): boolean {
  const autorisees = (process.env.EMAILS_AUTORISES ?? "")
    .split(",")
    .map((adresse) => adresse.trim().toLowerCase())
    .filter(Boolean);

  return autorisees.length === 0 || (email !== undefined && autorisees.includes(email.toLowerCase()));
}

export async function mettreAJourSession(request: NextRequest) {
  let reponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesAEcrire) {
          cookiesAEcrire.forEach(({ name, value }) => request.cookies.set(name, value));
          reponse = NextResponse.next({ request });
          cookiesAEcrire.forEach(({ name, value, options }) =>
            reponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Vérifie le jeton auprès de Supabase et le rafraîchit si nécessaire
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const chemin = request.nextUrl.pathname;
  const cheminPublic = CHEMINS_PUBLICS.some((prefixe) => chemin.startsWith(prefixe));

  // Compte connecté mais non autorisé : aucune page ni aucune route ne lui répond
  if (user && !estAdresseAutorisee(user.email)) {
    return chemin.startsWith("/api")
      ? NextResponse.json({ erreur: "Accès refusé." }, { status: 403 })
      : new NextResponse("Accès refusé : cette adresse n'est pas autorisée.", { status: 403 });
  }

  if (!user && !cheminPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/connexion";
    return NextResponse.redirect(url);
  }

  return reponse;
}
