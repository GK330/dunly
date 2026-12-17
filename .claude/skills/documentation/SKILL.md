---
name: documentation
description: Mettre à jour la documentation de Dunly (docs/) quand le code, une règle métier ou une décision change. À utiliser avant de terminer toute modification qui touche une règle métier, un écran, une variable d'environnement, un service ou un choix d'architecture, et quand on demande d'écrire un ADR.
---

# Mettre à jour la documentation

La documentation est dans `docs/` et se modifie dans la **même demande de fusion** que le code. Règles complètes : `docs/contribuer.md`.

## 1. Repérer ce que le changement touche

| Le changement touche… | Fichiers à relire et mettre à jour |
| --- | --- |
| une règle métier (seuil, délai, calcul, statut, catégorie) | `docs/metier/*.md`, puis `docs/guide/*.md` si l'utilisateur le voit |
| un écran, un bouton, un parcours | `docs/guide/*.md` (libellés exacts de l'interface) |
| une variable d'environnement | `.env.example` et `docs/technique/configuration.md` |
| une table ou un script SQL | `docs/technique/base-de-donnees.md` |
| une tâche de fond, une route de service, une intégration | `docs/technique/taches-et-integrations.md` |
| un outil, un service, un compromis d'architecture | un nouvel ADR |

Cherchez les mots du changement dans `docs/` (`grep -ri`) : une règle est souvent citée à deux endroits (métier et guide).

## 2. Écrire un ADR quand une décision change

1. Copier `docs/adr/modele.md` en `docs/adr/NNNN-titre-court.md` (numéro suivant).
2. Statut `Proposé` si le code n'est pas encore sur `main`, sinon `Accepté`.
3. S'il remplace une décision : écrire `Remplace [ADR-XXXX](./XXXX-….md)` dans le contexte, et dans l'ancien ADR changer **uniquement** la ligne de statut en `Remplacé par [ADR-NNNN](./NNNN-….md)`.
4. Ajouter la ligne dans `docs/adr/index.md` (le statut de l'index doit être identique).
5. Ne jamais réécrire le contenu d'un ADR accepté.

## 3. Style

- Français, phrases courtes, voix active.
- Guide : écrit pour l'utilisateur, vouvoiement, libellés exacts des boutons entre guillemets.
- Métier : des règles vérifiables, chiffrées, sans détail d'implémentation.
- Aucune donnée réelle (nom de client, adresse e-mail, téléphone, secret) : le dépôt et le site sont publics.

## 4. Vérifier

```powershell
npx vitest run tests/documentation.test.ts
cd docs; npm run build   # liens morts = échec
```

Le test compare les valeurs chiffrées des pages métier aux constantes du code : s'il échoue après un changement de règle, c'est la documentation qu'il faut corriger, pas le test, sauf si la page a été restructurée.
