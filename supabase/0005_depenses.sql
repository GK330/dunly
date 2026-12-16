-- =====================================================================
-- Dunly · 0005_depenses.sql
-- Dépenses de l'entreprise et versements personnels, pour le tableau de bord.
-- OBLIGATOIRE : à exécuter dans le SQL Editor de Supabase, après 0004.
-- Le script peut être exécuté plusieurs fois.
-- =====================================================================

-- Une ligne par sortie d'argent : une dépense de l'entreprise (prestataire, nom de
-- domaine, matériel…) ou un versement que le dirigeant se fait (catégorie « versement »).
-- Le montant est en francs CFA, comme les factures.
create table if not exists public.depenses (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid()
              references auth.users (id) on delete cascade,
  libelle     text not null check (char_length(libelle) between 1 and 150),
  categorie   text not null default 'autre'
              check (categorie in ('prestataire', 'site', 'materiel', 'publicite', 'deplacement', 'frais', 'autre', 'versement')),
  montant     numeric(12, 2) not null check (montant > 0),
  payee_le    date not null,
  created_at  timestamptz not null default now()
);

create index if not exists depenses_user_date_idx on public.depenses (user_id, payee_le);

alter table public.depenses enable row level security;

drop policy if exists "Chacun lit ses dépenses" on public.depenses;
create policy "Chacun lit ses dépenses"
  on public.depenses for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Chacun enregistre ses dépenses" on public.depenses;
create policy "Chacun enregistre ses dépenses"
  on public.depenses for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Chacun supprime ses dépenses" on public.depenses;
create policy "Chacun supprime ses dépenses"
  on public.depenses for delete to authenticated
  using ((select auth.uid()) = user_id);
