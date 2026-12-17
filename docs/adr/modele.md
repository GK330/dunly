# Modèle d'ADR

Copiez ce fichier en `NNNN-titre-court.md` (numéro suivant, jamais réutilisé), puis ajoutez la ligne dans l'[index](./index.md).

```markdown
# ADR-NNNN : Titre à l'infinitif ou nominal

- **Statut** : Proposé | Accepté | Remplacé par [ADR-NNNN](./NNNN-titre.md) | Abandonné
- **Date** : AAAA-MM-JJ

## Contexte

Le problème, les contraintes et les forces en présence. Des faits, pas la solution.

## Décision

Ce qui est décidé, en une ou deux phrases affirmatives, puis les détails utiles.

## Conséquences

- Positives : ce que la décision apporte.
- Négatives : ce qu'elle coûte, ce qu'elle empêche, la dette acceptée.

## Alternatives écartées

- Option : pourquoi elle n'a pas été retenue.
```

## Règles

1. Un ADR accepté **ne se réécrit pas**. Si la décision change, on écrit un nouvel ADR qui la remplace, et on change seulement le statut de l'ancien en « Remplacé par ADR-NNNN ».
2. Le nouvel ADR cite celui qu'il remplace dans son contexte (« Remplace ADR-NNNN »).
3. Une coquille ou un lien cassé peuvent être corrigés sans nouvel ADR.
4. Un ADR « Proposé » décrit une décision dont le code n'est pas encore en production.
