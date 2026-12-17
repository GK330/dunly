# ADR-0008 : Pas de file d'attente : traitement après réponse et tournée de rattrapage

- **Statut** : Accepté
- **Date** : 2026-12-08

## Contexte

Remplace [ADR-0006](./0006-file-attente-et-quotas-redis.md). L'application est devenue un outil interne : quelques comptes, quelques dizaines de factures par mois. QStash et Redis coûtaient plus en configuration qu'ils n'apportaient.

## Décision

1. Un traitement long (lecture d'un PDF, classement d'une réponse) se poursuit **après** la réponse HTTP, avec `after()` de Next.js, et quelques nouvelles tentatives espacées en cas d'erreur passagère.
2. Ce qui reste en plan (relance sans texte, réponse non classée, envoi échoué) est **repris par la tournée quotidienne** (`/api/jobs/relances-quotidiennes`).
3. Chaque étape de la tournée est **idempotente** : la relancer deux fois ne crée ni doublon ni double envoi.

## Conséquences

- Positives : deux services en moins ; tout le comportement est lisible dans le code.
- Négatives : en cas de panne, un traitement peut attendre la tournée suivante (jusqu'à 24 h).
- Négatives : plus de quota technique par compte ; l'accès sur invitation ([ADR-0014](./0014-acces-equipe-testeurs-invitation.md)) limite le nombre d'utilisateurs.

## Alternatives écartées

- Garder QStash : fiable, mais surdimensionné pour le volume.
