# ADR-0009 : Une boîte Gmail unique pour envoyer et lire

- **Statut** : Accepté
- **Date** : 2026-12-08

## Contexte

Remplace [ADR-0005](./0005-resend-pour-les-emails.md). L'entreprise travaille avec une boîte Gmail. Les clients doivent recevoir les e-mails depuis cette adresse connue et y répondre normalement.

## Décision

1. Tous les e-mails (factures, devis, relances, reçus, rappels, notifications) partent de la boîte Gmail de l'entreprise, en SMTP, avec un **mot de passe d'application** Google.
2. Les réponses sont lues dans la même boîte, en IMAP.
3. Chaque relance part avec une adresse de réponse qui lui est propre : `nom+relance-<id>@gmail.com`. Gmail remet ces messages dans la même boîte ; l'identifiant permet de rattacher la réponse à la bonne relance et à la bonne facture.

## Conséquences

- Positives : aucun domaine à vérifier ; les clients voient l'adresse habituelle ; les échanges restent dans Gmail.
- Négatives : Gmail limite le volume d'envoi quotidien (suffisant pour l'usage).
- Négatives : le mot de passe d'application donne accès à toute la boîte : il ne vit que dans les variables d'environnement, jamais dans le code.
- Négatives : les comptes de test ne doivent pas utiliser cette boîte ([ADR-0014](./0014-acces-equipe-testeurs-invitation.md)).

## Alternatives écartées

- Outlook / Microsoft 365 : l'entreprise n'utilise pas cette messagerie.
- API Gmail avec OAuth : plus propre, mais validation de l'application par Google longue pour un outil interne.
