# ADR-0017 : Documentation dans le dépôt, publiée sur GitHub Pages

- **Statut** : Accepté
- **Date** : 2026-12-17

## Contexte

La documentation était éparpillée : un `README.md`, des analyses ponctuelles, et surtout des décisions jamais écrites. Elle doit servir trois publics : les utilisateurs (mode d'emploi), les développeurs (règles métier, technique) et les agents d'IA qui modifient le code. Elle doit aussi être consultable par une adresse web.

## Décision

1. **Une seule source** : des fichiers Markdown dans `docs/` (guide, métier, technique, ADR), versionnés avec le code et modifiés dans la même demande de fusion que lui.
2. **Accès de l'agent** : `AGENTS.md` (et `CLAUDE.md`, qui l'importe) pointe vers `docs/` et impose de mettre la documentation à jour ; une compétence (`.claude/skills/documentation/`) décrit la marche à suivre.
3. **Contrôles automatiques** : `tests/documentation.test.ts` vérifie les ADR (statuts, liens de remplacement, index), les liens internes, les variables d'environnement et les **valeurs métier** citées dans la documentation (seuils de relance, pauses, parité…) contre les constantes du code. Ces tests tournent avant chaque déploiement.
4. **Publication** : le même dossier est construit par VitePress et publié sur GitHub Pages par un workflow, à chaque modification de `docs/` sur `main`.

## Conséquences

- Positives : la documentation ne peut pas contredire silencieusement une règle chiffrée du code : le déploiement échoue.
- Positives : le site public est toujours la version de `main`, sans copie manuelle.
- Négatives : les parties non chiffrées (explications, mode d'emploi) ne sont pas vérifiables automatiquement ; elles reposent sur la discipline et sur la compétence de l'agent.

## Alternatives écartées

- Notion : pas versionné avec le code, invisible pour un agent sans connecteur, et vite désynchronisé.
- Docusaurus : très complet, mais plus lourd (React, plus de configuration) qu'il n'en faut pour une trentaine de pages.
- GitHub Wiki : dépôt séparé, hors des demandes de fusion.
