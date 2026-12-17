-- =====================================================================
-- Dunly · 0004_gmail_recus.sql
-- Réponses des clients lues dans Gmail, paiements et reçus, pièces jointes.
-- OBLIGATOIRE : à exécuter dans le SQL Editor de Supabase, après 0002
-- (0003 est facultatif). Le script peut être exécuté plusieurs fois, et
-- nettoie ce qu'une version précédente (Outlook) aurait créé.
-- =====================================================================

-- Restes de la version Outlook, si elle a été installée
drop table if exists public.connexion_outlook;
drop index if exists public.relances_conversation_idx;
alter table public.relances drop column if exists conversation_id;

-- L'identifiant du message reçu n'est plus celui de Resend
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'reponses_clients'
      and column_name = 'email_resend_id'
  ) then
    alter table public.reponses_clients rename column email_resend_id to email_id;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- Paiements : une facture peut être réglée en plusieurs fois, et chaque
-- paiement a son reçu numéroté. La facture passe en « payée » quand le
-- total des paiements atteint son montant.
-- ---------------------------------------------------------------------
create table if not exists public.paiements (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid()
                  references auth.users (id) on delete cascade,
  facture_id      uuid not null references public.factures (id) on delete cascade,
  montant         numeric(12, 2) not null check (montant > 0),
  paye_le         date not null,
  mode_paiement   text not null default 'autre'
                  check (mode_paiement in ('virement', 'especes', 'mobile_money', 'cheque', 'carte', 'autre')),
  recu_numero     text check (recu_numero is null or char_length(recu_numero) <= 20),
  recu_envoye_le  timestamptz,
  created_at      timestamptz not null default now()
);

create index if not exists paiements_facture_idx on public.paiements (facture_id);
create index if not exists paiements_user_idx on public.paiements (user_id);

-- Numérotation continue : un numéro de reçu n'est attribué qu'une fois par indépendant
create unique index if not exists paiements_recu_numero_unique
  on public.paiements (user_id, recu_numero)
  where recu_numero is not null;

alter table public.paiements enable row level security;

drop policy if exists "Chacun lit ses paiements" on public.paiements;
create policy "Chacun lit ses paiements"
  on public.paiements for select to authenticated
  using ((select auth.uid()) = user_id);

-- La facture réglée doit appartenir au même utilisateur
drop policy if exists "Chacun enregistre ses paiements" on public.paiements;
create policy "Chacun enregistre ses paiements"
  on public.paiements for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.factures f
      where f.id = facture_id and f.user_id = (select auth.uid())
    )
  );

drop policy if exists "Chacun modifie ses paiements" on public.paiements;
create policy "Chacun modifie ses paiements"
  on public.paiements for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Chacun supprime ses paiements" on public.paiements;
create policy "Chacun supprime ses paiements"
  on public.paiements for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Les factures déjà marquées payées reçoivent un paiement du montant total
insert into public.paiements (user_id, facture_id, montant, paye_le)
select f.user_id, f.id, f.montant_ttc, (f.payee_le at time zone 'Europe/Paris')::date
from public.factures f
where f.statut = 'payee'
  and f.montant_ttc is not null
  and not exists (select 1 from public.paiements p where p.facture_id = f.id);

-- Restes d'une version précédente, où le reçu était porté par la facture
drop index if exists public.factures_recu_numero_unique;
alter table public.factures
  drop column if exists mode_paiement,
  drop column if exists recu_numero,
  drop column if exists recu_envoye_le;

-- Date du dernier envoi de la facture au client depuis l'application
alter table public.factures add column if not exists envoyee_le timestamptz;

-- Coordonnées de l'entreprise, affichées en tête des reçus
alter table public.parametres
  add column if not exists coordonnees text not null default ''
    check (char_length(coordonnees) <= 500);

-- ---------------------------------------------------------------------
-- Pièces jointes des relances : la facture d'origine (PDF) est jointe par
-- défaut, et l'utilisateur peut ajouter ses propres documents
-- ---------------------------------------------------------------------
alter table public.relances
  add column if not exists joindre_facture boolean not null default true;

create table if not exists public.pieces_jointes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid()
              references auth.users (id) on delete cascade,
  relance_id  uuid not null references public.relances (id) on delete cascade,
  nom         text not null check (char_length(nom) between 1 and 150),
  type        text not null check (char_length(type) <= 100),
  taille      integer not null check (taille > 0),
  chemin      text not null unique,
  created_at  timestamptz not null default now()
);

create index if not exists pieces_jointes_relance_idx on public.pieces_jointes (relance_id);

alter table public.pieces_jointes enable row level security;

drop policy if exists "Chacun lit ses pièces jointes" on public.pieces_jointes;
create policy "Chacun lit ses pièces jointes"
  on public.pieces_jointes for select to authenticated
  using ((select auth.uid()) = user_id);

-- La relance à laquelle le document est joint doit appartenir au même utilisateur
drop policy if exists "Chacun joint ses documents" on public.pieces_jointes;
create policy "Chacun joint ses documents"
  on public.pieces_jointes for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.relances r
      where r.id = relance_id and r.user_id = (select auth.uid())
    )
  );

drop policy if exists "Chacun retire ses pièces jointes" on public.pieces_jointes;
create policy "Chacun retire ses pièces jointes"
  on public.pieces_jointes for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Stockage : bucket privé, un dossier par utilisateur, 10 Mo par fichier
insert into storage.buckets (id, name, public, file_size_limit)
values ('pieces-jointes', 'pieces-jointes', false, 10485760)
on conflict (id) do nothing;

drop policy if exists "Chacun dépose ses pièces jointes dans son dossier" on storage.objects;
create policy "Chacun dépose ses pièces jointes dans son dossier"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'pieces-jointes'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Chacun lit ses propres pièces jointes" on storage.objects;
create policy "Chacun lit ses propres pièces jointes"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'pieces-jointes'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Chacun supprime ses propres pièces jointes" on storage.objects;
create policy "Chacun supprime ses propres pièces jointes"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'pieces-jointes'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
