-- =====================================================================
-- Dunly · 0004_gmail_recus.sql
-- Réponses des clients lues dans Gmail, reçus de paiement.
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
-- Reçus de paiement
-- ---------------------------------------------------------------------
alter table public.factures
  add column if not exists mode_paiement text
    check (mode_paiement in ('virement', 'especes', 'mobile_money', 'cheque', 'carte', 'autre')),
  add column if not exists recu_numero text
    check (recu_numero is null or char_length(recu_numero) <= 20),
  add column if not exists recu_envoye_le timestamptz;

-- Numérotation continue : un numéro de reçu n'est attribué qu'une fois par indépendant
create unique index if not exists factures_recu_numero_unique
  on public.factures (user_id, recu_numero)
  where recu_numero is not null;

-- Coordonnées de l'entreprise, affichées en tête des reçus
alter table public.parametres
  add column if not exists coordonnees text not null default ''
    check (char_length(coordonnees) <= 500);
