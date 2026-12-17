# Architecture technique

## Vue d'ensemble

```text
 Navigateur ──► Next.js sur Vercel (pages + routes /api) ──► Supabase (Postgres + RLS, Auth, Storage)
                     │            │            │
                     │            │            └──► IA (API compatible OpenAI) : lecture, rédaction, classement
                     │            └──► Gmail : SMTP (envoi) et IMAP (relève des réponses)
                     └──► Telegram : notifications et bouton « Valider »

 Vercel Cron (7 h) ──► /api/jobs/relances-quotidiennes  (tournée)
 Telegram ──────────► /api/telegram/webhook            (messages reçus par le bot)
```

| Brique | Choix | Décision |
| --- | --- | --- |
| Application | Next.js 16 (App Router), React 19, TypeScript, Tailwind 4 | [ADR-0002](../adr/0002-nextjs-vercel.md) |
| Données, comptes, fichiers | Supabase | [ADR-0003](../adr/0003-supabase.md) |
| E-mail | Gmail SMTP/IMAP | [ADR-0009](../adr/0009-gmail-boite-unique.md) |
| Traitements longs | `after()` + tournée de rattrapage | [ADR-0008](../adr/0008-pas-de-file-attente.md) |
| Notifications | Bot Telegram | [ADR-0015](../adr/0015-notifications-telegram.md) |
| PDF | pdf-lib (fabrication), unpdf (lecture) | |

## Organisation du code

| Dossier | Contenu |
| --- | --- |
| `src/app/` | Pages et routes d'API (un dossier = une adresse, imposé par Next.js). |
| `src/components/` | Composants React. |
| `src/lib/` | Règles métier pures (`relances.ts`, `recu.ts`, `tableau-de-bord.ts`, `classification.ts`…) et accès aux services (`*-serveur.ts`, `messagerie.ts`, `telegram.ts`). |
| `src/lib/cas-usage/` | Règles à risque à dépendances injectées ([ADR-0013](../adr/0013-cas-usage-injectes.md)). |
| `src/lib/depots/` | Implémentations Supabase des dépôts des cas d'usage. |
| `src/lib/taches/` | Traitements de fond : relances, rappels, relève, Telegram. |
| `supabase/` | Scripts SQL du schéma, numérotés. |
| `tests/` | Tests Vitest. |
| `docs/` | Cette documentation. |

## Règles de conception

1. **Le front n'est jamais une source de confiance** : chaque route valide ses entrées (`src/lib/validation.ts`).
2. **Logique pure séparée du serveur** : un fichier sans import serveur est testable directement ; les fichiers serveur sont marqués `import "server-only"`.
3. **Montants en entiers** : calculs en centimes ou en francs entiers, jamais en flottants accumulés.
4. **Idempotence** des tâches de fond : un traitement relancé ne crée ni doublon ni double envoi (contraintes d'unicité, filtres sur le statut).
5. **Effets secondaires non bloquants** : une notification qui échoue est journalisée et n'annule pas le traitement principal.
6. **Secrets** uniquement dans les variables d'environnement ; le dépôt est public.

## Pages techniques

- [Configuration](./configuration.md)
- [Base de données](./base-de-donnees.md)
- [Tâches de fond et intégrations](./taches-et-integrations.md)
- [Qualité et tests](./qualite.md)
