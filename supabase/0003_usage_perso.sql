-- =====================================================================
-- Dunly · 0003_usage_perso.sql
-- Passage à un usage interne : le paiement par carte (Stripe) est retiré.
-- À exécuter une seule fois dans le SQL Editor de Supabase, après 0002.
-- L'application fonctionne aussi sans ce script : il ne fait que supprimer
-- des colonnes et une table devenues inutiles.
-- =====================================================================

alter table public.factures
  drop column jeton_paiement,
  drop column lien_ouvert_le,
  drop column stripe_session_id,
  drop column payee_par_carte;

alter table public.parametres
  drop column paiement_carte_actif;

drop table public.evenements_stripe;
