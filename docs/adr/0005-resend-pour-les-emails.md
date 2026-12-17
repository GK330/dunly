# ADR-0005 : Resend pour l'envoi des e-mails

- **Statut** : Remplacé par [ADR-0009](./0009-gmail-boite-unique.md)
- **Date** : 2026-10-16

## Contexte

Le projet d'école devait envoyer des relances par e-mail et recevoir les réponses des clients par webhook.

## Décision

Envoi par l'API Resend, réception des réponses par webhook Resend.

## Conséquences

- Positives : intégration simple, bonne délivrabilité.
- Négatives : il faut un nom de domaine vérifié ; les e-mails ne partent pas de la boîte habituelle de l'entreprise, les clients répondent à une adresse inconnue.

## Alternatives écartées

- SMTP d'une boîte existante : écarté à l'époque, faute de boîte d'entreprise. C'est ce choix qui a été retenu ensuite.
