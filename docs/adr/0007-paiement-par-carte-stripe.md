# ADR-0007 : Paiement des factures par carte avec Stripe

- **Statut** : Remplacé par [ADR-0010](./0010-usage-interne-fcfa.md)
- **Date** : 2026-10-25

## Contexte

Dans le projet d'école, chaque relance contenait un lien pour payer la facture en ligne.

## Décision

Paiement par carte via Stripe Checkout (mode test), avec une page de paiement publique et un webhook qui marquait la facture payée.

## Conséquences

- Positives : le client paie en un clic.
- Négatives : frais par transaction ; Stripe n'est pas disponible pour une entreprise qui facture au Togo, où les clients paient par virement, espèces ou mobile money.
