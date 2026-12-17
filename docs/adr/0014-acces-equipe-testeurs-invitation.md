# ADR-0014 : Accès réservé : équipe, comptes de test et code d'invitation

- **Statut** : Accepté
- **Date** : 2026-12-17

## Contexte

L'application est en ligne et la boîte Gmail de l'entreprise y est branchée. Des bêta-testeurs doivent pouvoir l'essayer sans voir les données de l'entreprise, ni envoyer d'e-mails en son nom. La vérification de l'adresse e-mail à l'inscription était un frein.

## Décision

1. **Équipe** : les adresses de `EMAILS_AUTORISES` utilisent l'application complète, avec la boîte Gmail.
2. **Comptes de test** : dès qu'une équipe est définie, tout autre compte est un compte de test. Il a ses propres données (vides au départ), mais **aucun envoi d'e-mail ni relève de la boîte**.
3. **Inscription sur code d'invitation** (`CODE_INVITATION`), sans vérification de l'e-mail. Le compte est créé par le serveur, marqué `invite`, et le code est comparé en temps constant.

## Conséquences

- Positives : un testeur s'inscrit en une minute ; la boîte de l'entreprise reste protégée.
- Négatives : un testeur ne peut pas essayer les envois ; il reçoit ses notifications par Telegram ([ADR-0015](./0015-notifications-telegram.md)).
- Négatives : changer le code ferme les inscriptions, mais ne supprime pas les comptes existants.

## Alternatives écartées

- Vérification de l'e-mail par lien : friction, et e-mails envoyés depuis la boîte de l'entreprise.
- Liste blanche des testeurs : il fallait modifier la configuration et redéployer pour chaque testeur.
