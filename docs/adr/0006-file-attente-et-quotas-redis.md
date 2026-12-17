# ADR-0006 : File d'attente QStash et quotas Redis

- **Statut** : Remplacé par [ADR-0008](./0008-pas-de-file-attente.md)
- **Date** : 2026-10-16

## Contexte

La lecture d'un PDF par l'IA prend plusieurs secondes ; le projet d'école devait aussi supporter plusieurs utilisateurs et limiter le coût de l'IA par compte.

## Décision

Les traitements longs passent par une file d'attente (Upstash QStash) ; un nombre maximal de lectures de PDF par utilisateur est compté dans Upstash Redis.

## Conséquences

- Positives : traitements relancés automatiquement en cas d'échec ; coût de l'IA borné.
- Négatives : deux services de plus à configurer et à surveiller, pour une application qui n'a plus qu'un usage interne.
