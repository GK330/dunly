# ADR-0013 : Règles métier dans des cas d'usage à dépendances injectées

- **Statut** : Accepté
- **Date** : 2026-12-16

## Contexte

Les règles les plus risquées (envoi d'une relance, enregistrement d'un paiement, rappels d'échéance) étaient écrites directement contre Supabase et Gmail : impossibles à tester sans vraie base ni vrai envoi. La couverture des traitements était de 0 %.

## Décision

Ces règles vivent dans des **cas d'usage** (`src/lib/cas-usage/`) qui reçoivent leurs dépendances en paramètre : un dépôt (accès aux données), l'envoi d'e-mail, la date du jour. Les implémentations réelles sont dans `src/lib/depots/` ; les tests utilisent des dépôts en mémoire.

Les calculs purs (montants, numéros, niveaux de relance, classification) restent dans des fichiers sans dépendance au serveur (`relances.ts`, `recu.ts`, `tableau-de-bord.ts`…).

## Conséquences

- Positives : les règles d'argent et d'envoi sont testées sans réseau, en quelques millisecondes.
- Négatives : deux fichiers par cas d'usage (règle + dépôt) ; le reste du code n'est pas encore migré.

## Alternatives écartées

- Tests contre une vraie base Supabase : lents, et ne vérifient pas les envois.
- Migration complète vers une architecture par couches : trop coûteuse d'un coup ; migration progressive.
