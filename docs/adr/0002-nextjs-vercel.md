# ADR-0002 : Next.js (App Router) hébergé sur Vercel, à Paris

- **Statut** : Accepté
- **Date** : 2026-10-16

## Contexte

Il fallait une application web avec des pages, une API et des traitements planifiés, développée par une seule personne, sans serveur à administrer.

## Décision

Une seule application Next.js (App Router, React, TypeScript), qui porte à la fois les pages et les routes d'API, hébergée sur Vercel. Les fonctions tournent dans la région de Paris (`cdg1`, dans `vercel.json`), au plus près de la base Supabase. La tâche quotidienne est une tâche planifiée Vercel.

## Conséquences

- Positives : un seul dépôt, un seul déploiement à chaque fusion dans `main` ; aucune machine à maintenir.
- Positives : Vercel exécute `lint`, `typecheck`, `test` puis `build` avant chaque mise en ligne (porte de qualité).
- Négatives : l'offre gratuite de Vercel limite les tâches planifiées à une par jour (voir [ADR-0016](./0016-releve-frequente-github-actions.md)) et la durée d'une fonction à quelques minutes.
- Négatives : Next.js 16 diffère de ce que connaissent la plupart des outils ; `AGENTS.md` impose de lire la documentation installée avant d'écrire du code.

## Alternatives écartées

- Front React + API séparée (Express) : deux déploiements pour une personne seule.
- Serveur virtuel : administration, sauvegardes et certificats à gérer soi-même.
