"use client";

import { useEffect } from "react";

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="fr">
      <body>
        <main style={{ maxWidth: 640, margin: "0 auto", padding: 32, fontFamily: "sans-serif" }}>
          <h1>Une erreur est survenue</h1>
          <p>Rechargez la page ou réessayez dans quelques instants.</p>
        </main>
      </body>
    </html>
  );
}
