import { lireSaisieDocument, numeroAutomatique, pdfDuDocument } from "@/lib/documents";
import { reponseErreurBase, reponseNonConnecte } from "@/lib/reponses-api";
import { creerClientServeur } from "@/lib/supabase/server";
import { ErreurValidation, lireCorps } from "@/lib/validation";

// Aperçu du PDF d'une facture ou d'un devis en cours de saisie : rien n'est enregistré
export async function POST(request: Request) {
  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return reponseNonConnecte("voir un aperçu");
  }

  try {
    const corps = await lireCorps(request);
    if (corps.type !== "facture" && corps.type !== "devis") {
      throw new ErreurValidation("Type de document inconnu.");
    }

    const saisie = await lireSaisieDocument(supabase, corps, corps.type);
    // L'aperçu montre le numéro que le document recevra
    const numero = saisie.numero ?? (await numeroAutomatique(supabase, corps.type, saisie.emisLe));
    const pdf = await pdfDuDocument(supabase, user.id, corps.type, saisie, numero);

    return new Response(Buffer.from(pdf), {
      headers: { "Content-Type": "application/pdf", "Cache-Control": "no-store" },
    });
  } catch (erreur) {
    return reponseErreurBase(erreur, "Erreur lors de la préparation de l'aperçu");
  }
}
