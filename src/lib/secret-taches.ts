// Les tâches planifiées (tournée de Vercel, relève de GitHub Actions) joignent
// « Authorization: Bearer <CRON_SECRET> ». Rend la réponse d'erreur, ou null si l'appel est autorisé.
export function refuserTacheNonAutorisee(request: Request, nom: string): Response | null {
  const secret = process.env.CRON_SECRET;

  if (!secret) {
    console.error(`CRON_SECRET n'est pas définie : ${nom} refusée.`);
    return Response.json({ erreur: "Configuration incomplète." }, { status: 500 });
  }

  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ erreur: "Accès refusé." }, { status: 401 });
  }

  return null;
}
