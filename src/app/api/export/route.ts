import { composerExport, type DepenseExportee, type RevenuExporte } from "@/lib/export-comptable";
import { aujourdhuiParis } from "@/lib/facture";
import type { ModePaiement } from "@/lib/recu";
import { reponseNonConnecte } from "@/lib/reponses-api";
import { creerClientServeur } from "@/lib/supabase/server";

type PaiementLu = {
  paye_le: string;
  montant: number;
  mode_paiement: ModePaiement;
  factures: { numero: string | null; clients: { nom: string } | null } | null;
};

// Fichier des revenus et des dépenses d'une année, pour le comptable : /api/export?annee=2026
export async function GET(request: Request) {
  const supabase = await creerClientServeur();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return reponseNonConnecte("exporter vos comptes");

  const anneeCourante = Number(aujourdhuiParis().slice(0, 4));
  const demandee = Number(new URL(request.url).searchParams.get("annee"));
  const annee =
    Number.isInteger(demandee) && demandee >= 2000 && demandee <= anneeCourante ? demandee : anneeCourante;

  const debut = `${annee}-01-01`;
  const fin = `${annee}-12-31`;

  const [paiements, depenses] = await Promise.all([
    supabase
      .from("paiements")
      .select("paye_le, montant, mode_paiement, factures(numero, clients(nom))")
      .gte("paye_le", debut)
      .lte("paye_le", fin),
    supabase
      .from("depenses")
      .select("payee_le, montant, categorie, libelle")
      .gte("payee_le", debut)
      .lte("payee_le", fin),
  ]);

  if (paiements.error || depenses.error) {
    console.error("Export impossible :", paiements.error ?? depenses.error);
    return Response.json({ erreur: "L'export a échoué. Réessayez plus tard." }, { status: 500 });
  }

  const revenus: RevenuExporte[] = ((paiements.data ?? []) as unknown as PaiementLu[]).map((paiement) => ({
    paye_le: paiement.paye_le,
    montant: paiement.montant,
    mode_paiement: paiement.mode_paiement,
    facture: paiement.factures?.numero ?? null,
    client: paiement.factures?.clients?.nom ?? null,
  }));

  const csv = composerExport(annee, revenus, (depenses.data ?? []) as DepenseExportee[]);

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="comptes-${annee}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
