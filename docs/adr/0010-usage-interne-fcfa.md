# ADR-0010 : Usage interne, montants en francs CFA, pas de paiement en ligne

- **Statut** : Accepté
- **Date** : 2026-12-08

## Contexte

Remplace [ADR-0007](./0007-paiement-par-carte-stripe.md). Dunly n'est plus un projet d'école mais l'outil de facturation d'une petite entreprise dont le dirigeant est en France et les clients au Togo.

## Décision

1. Tous les montants sont en **francs CFA**, sans centimes. L'équivalent en euros est affiché à la parité fixe (1 € = 655,957 FCFA).
2. **Pas de paiement en ligne** : l'utilisateur enregistre lui-même les paiements reçus (virement, espèces, mobile money, chèque…), y compris en plusieurs fois.
3. Les services utiles au projet d'école mais pas à l'usage interne sont retirés (Stripe, Resend, QStash, Redis, outils d'observabilité).

## Conséquences

- Positives : l'outil colle aux usages réels des clients ; moins de services, moins de coûts.
- Négatives : le paiement n'est pas constaté automatiquement : c'est l'utilisateur qui le saisit.
- Négatives : les dates sont calculées à l'heure de Paris (une à deux heures d'écart avec Lomé).
