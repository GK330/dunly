# ADR-0003 : Supabase pour la base, l'authentification et les fichiers

- **Statut** : Accepté
- **Date** : 2026-10-16

## Contexte

Les données sont des factures et des informations de clients : elles doivent être cloisonnées par compte. Il faut aussi une authentification et un stockage privé pour les PDF.

## Décision

Supabase fournit la base Postgres, l'authentification et le stockage. **Toutes les tables ont la Row Level Security activée** : un utilisateur ne lit et n'écrit que ses lignes (`user_id = auth.uid()`). Les fichiers sont dans un compartiment privé, rangés par `<user_id>/…`.

Les traitements sans utilisateur connecté (tournée, relève, webhook Telegram) utilisent un client administrateur qui ignore la RLS ; ils filtrent alors **toujours** explicitement sur `user_id`.

Le schéma évolue par scripts SQL numérotés dans `supabase/`, exécutés dans l'ordre.

## Conséquences

- Positives : le cloisonnement est garanti par la base, pas seulement par le code.
- Négatives : le client administrateur est un point sensible ; son usage est limité aux tâches de fond (`src/lib/supabase/admin.ts`, marqué `server-only`).
- Négatives : pas d'outil de migration automatique ; les scripts sont à exécuter à la main.

## Alternatives écartées

- Base Postgres seule + authentification maison : plus de code de sécurité à écrire et à tester.
- Firebase : modèle de données non relationnel, mal adapté aux factures, paiements et relances liés entre eux.
