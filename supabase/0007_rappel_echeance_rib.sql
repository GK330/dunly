-- =====================================================================
-- Dunly · 0007_rappel_echeance_rib.sql
-- Rappel envoyé au client la veille de l'échéance, avec le RIB en pièce jointe.
-- OBLIGATOIRE : à exécuter dans le SQL Editor de Supabase, après 0006.
-- Le script peut être exécuté plusieurs fois.
-- =====================================================================

-- Réglage du rappel et RIB de l'entreprise (fichier déposé dans le bucket privé « pieces-jointes »)
alter table public.parametres
  add column if not exists rappel_veille boolean not null default false,
  add column if not exists rib_chemin text check (rib_chemin is null or char_length(rib_chemin) <= 300),
  add column if not exists rib_nom text check (rib_nom is null or char_length(rib_nom) <= 150),
  add column if not exists rib_type text check (rib_type is null or char_length(rib_type) <= 100);

-- Date d'envoi du rappel d'échéance : un seul rappel par facture
alter table public.factures
  add column if not exists rappel_echeance_envoye_le timestamptz;
