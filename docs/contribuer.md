# Maintenir cette documentation

Cette documentation vit dans le dépôt, à côté du code ([ADR-0017](./adr/0017-documentation-dans-le-depot.md)). Elle se modifie **dans la même demande de fusion** que le code qu'elle décrit.

## Où écrire quoi

| Vous changez… | Mettez à jour |
| --- | --- |
| une règle métier (seuil, pause, calcul, statut) | `docs/metier/` et, si l'utilisateur le voit, `docs/guide/` |
| un écran ou un parcours | `docs/guide/` |
| un service, une variable, une table, une tâche | `docs/technique/` |
| une décision structurante (outil, architecture, compromis) | un **nouvel** ADR dans `docs/adr/` |

## Quand une décision change

1. Créer un nouvel ADR à partir du [modèle](./adr/modele.md), avec le numéro suivant.
2. Dans son contexte, écrire « Remplace ADR-NNNN ».
3. Dans l'ancien ADR, changer **seulement** le statut : `Remplacé par [ADR-NNNN](./NNNN-titre.md)`. Ne pas réécrire le reste : c'est l'historique.
4. Mettre à jour l'index des ADR et les pages métier ou techniques concernées.

Un ADR « Proposé » passe à « Accepté » quand le code correspondant arrive sur `main`.

## Ce qui est vérifié automatiquement

`tests/documentation.test.ts` tourne avec les autres tests, avant chaque déploiement :

- chaque ADR a un statut et une date valides, figure dans l'index, et ses liens de remplacement sont réciproques ;
- chaque lien interne pointe vers une page existante ;
- chaque variable de `.env.example` est décrite dans la configuration, et chaque variable lue par le code figure dans `.env.example` ;
- les **valeurs métier** citées (seuils de relance, délais, pauses, parité, taux par défaut, listes de statuts et de catégories) correspondent aux constantes du code.

Ce qui ne peut pas être vérifié par un programme (justesse d'une explication, clarté du mode d'emploi) relève de la relecture et de la compétence `documentation` de l'agent (`.claude/skills/documentation/SKILL.md`).

## Voir le site en local

```powershell
cd docs
npm install
npm run dev
```

Le site public est reconstruit automatiquement à chaque modification de `docs/` sur `main`.
