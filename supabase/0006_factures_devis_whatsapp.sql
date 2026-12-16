-- =====================================================================
-- Dunly · 0006_factures_devis_whatsapp.sql
-- Factures créées dans l'application, devis, téléphone des clients (WhatsApp).
-- OBLIGATOIRE : à exécuter dans le SQL Editor de Supabase, après 0005.
-- Le script peut être exécuté plusieurs fois.
-- =====================================================================

-- Téléphone du client, au format international (+228…), pour le relancer par WhatsApp
alter table public.clients
  add column if not exists telephone text
    check (telephone is null or char_length(telephone) <= 20);

-- Facture créée dans l'application : son objet et ses lignes (désignation, quantité, prix unitaire).
-- Une facture importée ou saisie à la main n'a pas de lignes.
alter table public.factures
  add column if not exists objet text check (objet is null or char_length(objet) <= 200),
  add column if not exists lignes jsonb;

-- Modalités de paiement et mentions imprimées au bas des factures et des devis
alter table public.parametres
  add column if not exists mentions_facture text not null default ''
    check (char_length(mentions_facture) <= 600);

-- ---------------------------------------------------------------------
-- Devis : proposition chiffrée, transformée en facture quand le client accepte
-- ---------------------------------------------------------------------
create table if not exists public.devis (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid()
                     references auth.users (id) on delete cascade,
  client_id          uuid not null references public.clients (id) on delete restrict,
  numero             text not null check (char_length(numero) between 1 and 50),
  objet              text check (objet is null or char_length(objet) <= 200),
  lignes             jsonb not null,
  montant            numeric(12, 2) not null check (montant > 0),
  emis_le            date not null,
  valable_jusqu_au   date not null,
  statut             text not null default 'brouillon'
                     check (statut in ('brouillon', 'envoye', 'accepte', 'refuse')),
  envoye_le          timestamptz,
  -- Facture née de ce devis, une fois accepté
  facture_id         uuid references public.factures (id) on delete set null,
  created_at         timestamptz not null default now(),
  check (valable_jusqu_au >= emis_le)
);

create unique index if not exists devis_numero_unique on public.devis (user_id, numero);
create index if not exists devis_client_idx on public.devis (client_id);

alter table public.devis enable row level security;

drop policy if exists "Chacun lit ses devis" on public.devis;
create policy "Chacun lit ses devis"
  on public.devis for select to authenticated
  using ((select auth.uid()) = user_id);

-- Le client du devis doit appartenir au même utilisateur
drop policy if exists "Chacun crée ses devis" on public.devis;
create policy "Chacun crée ses devis"
  on public.devis for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.clients c
      where c.id = client_id and c.user_id = (select auth.uid())
    )
  );

drop policy if exists "Chacun modifie ses devis" on public.devis;
create policy "Chacun modifie ses devis"
  on public.devis for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Chacun supprime ses devis" on public.devis;
create policy "Chacun supprime ses devis"
  on public.devis for delete to authenticated
  using ((select auth.uid()) = user_id);
