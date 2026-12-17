<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Documentation du projet

Avant de modifier le code, lisez la documentation qui le concerne dans `docs/` :

- `docs/metier/` : règles métier (seuils, statuts, calculs). Elle fait foi sur le comportement attendu.
- `docs/technique/` : architecture, configuration, base de données, tâches de fond.
- `docs/adr/index.md` : décisions déjà prises et options déjà écartées. Ne reproposez pas une option écartée sans nouvel argument.
- `docs/guide/` : mode d'emploi utilisateur.

Toute modification qui change une règle, un écran, une variable ou une décision met à jour `docs/` **dans le même commit**. Une décision qui change donne lieu à un nouvel ADR ; un ADR accepté n'est jamais réécrit. Suivez la compétence `documentation` (`.claude/skills/documentation/SKILL.md`) et `docs/contribuer.md`.

`tests/documentation.test.ts` vérifie la cohérence des ADR, des liens, des variables et des valeurs métier : il tourne avant chaque déploiement.
