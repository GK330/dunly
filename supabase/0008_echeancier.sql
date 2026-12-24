-- =====================================================================
-- Dunly · 0008_echeancier.sql
-- Facture payée en plusieurs fois : liste des échéances (date et montant de chacune).
-- OBLIGATOIRE : à exécuter dans le SQL Editor de Supabase, après 0007, AVANT de déployer le code.
-- Le script peut être exécuté plusieurs fois.
-- =====================================================================

-- null : facture payée en une fois. Sinon, tableau ordonné de 2 à 12 échéances :
-- [{"date": "2026-12-15", "montant": 28000}, {"date": "2026-12-25", "montant": 28250}].
-- La colonne « echeance » garde l'échéance en cours (la première non réglée), calculée par l'application.
alter table public.factures
  add column if not exists echeancier jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'factures_echeancier_tableau'
  ) then
    alter table public.factures
      add constraint factures_echeancier_tableau check (
        echeancier is null
        or (jsonb_typeof(echeancier) = 'array' and jsonb_array_length(echeancier) between 2 and 12)
      );
  end if;
end $$;
