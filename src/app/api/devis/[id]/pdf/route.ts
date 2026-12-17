import { chargerDevis, saisieDepuisDevis } from "@/lib/devis-serveur";
import { pdfDuDocument } from "@/lib/documents";
import { reponseIntrouvable, reponseNonConnecte } from "@/lib/reponses-api";
import { creerClientServeur } from "@/lib/supabase/server";
import { estUuid } from "@/lib/validation";

// PDF du devis, fabriqué à la demande à partir de ce qui est enregistré
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return reponseNonConnecte("voir un devis");
  if (!estUuid(id)) return reponseIntrouvable("Devis");

  const charge = await chargerDevis(supabase, id);
  if (!charge) return reponseIntrouvable("Devis");

  const pdf = await pdfDuDocument(supabase, user.id, "devis", saisieDepuisDevis(charge), charge.devis.numero);

  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="devis-${charge.devis.numero.replace(/[^\w.-]+/g, "_")}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
