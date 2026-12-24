# ADR-0016 : Relève des réponses toutes les 10 minutes par GitHub Actions

- **Statut** : Accepté
- **Date** : 2026-12-17

## Contexte

La boîte Gmail n'est relevée qu'une fois par jour, par la tournée de 7 h : l'offre gratuite de Vercel n'autorise qu'une tâche planifiée par jour ([ADR-0002](./0002-nextjs-vercel.md)). Une réponse de client arrivée à 8 h n'est donc notifiée que le lendemain. De plus, seules les réponses à une relance sont relevées : un client qui répond à l'e-mail d'une facture ou d'un reçu est ignoré.

## Décision

1. Une route dédiée, `/api/jobs/releve-reponses`, protégée par `CRON_SECRET`, relève la boîte et classe les réponses.
2. Un workflow GitHub Actions l'appelle **toutes les 10 minutes** (gratuit pour un dépôt public). Le secret est stocké dans les secrets du dépôt, l'adresse du site dans une variable du dépôt (`APP_URL`).
3. Tout e-mail venant de l'adresse d'un client connu est relevé, et rattaché à la facture citée dans le sujet, sinon à sa dernière facture non payée, sinon à sa dernière facture. Un e-mail d'une adresse inconnue est ignoré.
4. Chaque réponse déclenche une notification, y compris une promesse de paiement.

## Conséquences

- Positives : réponse notifiée en dix minutes environ, sans coût.
- Négatives : GitHub peut retarder les tâches planifiées de quelques minutes, et les suspend après 60 jours sans activité sur le dépôt.
- Négatives : le secret de la tournée est stocké à deux endroits (Vercel et GitHub).

## Alternatives écartées

- Offre payante de Vercel : coût mensuel pour une seule fonction.
- Notifications push de Gmail (Pub/Sub) : instantané, mais projet Google Cloud et OAuth à mettre en place.
- Service de tâches planifiées externe (cron-job.org) : un compte et un service de plus, hors du dépôt.
