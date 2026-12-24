# Tâches de fond et intégrations

## La tournée quotidienne

`GET /api/jobs/relances-quotidiennes`, appelée chaque jour à 7 h (UTC) par Vercel avec `Authorization: Bearer <CRON_SECRET>`. Tout autre appel est refusé. Étapes, dans l'ordre :

1. Rédiger les relances restées sans texte.
2. Préparer les relances dues (et prévenir l'utilisateur).
3. Envoyer les relances validées (ou toutes, si la validation est désactivée) dont la date est atteinte.
4. Relever la boîte Gmail (une panne de Gmail n'arrête pas la tournée).
5. Classer les réponses en attente.
6. Envoyer les rappels d'échéance.
7. Envoyer le point du matin sur Telegram.

Chaque étape est idempotente : la tournée peut être relancée sans risque.

Déclenchement manuel en local :

```powershell
curl.exe -H "Authorization: Bearer <CRON_SECRET>" http://localhost:3000/api/jobs/relances-quotidiennes
```

## La relève fréquente

`GET /api/jobs/releve-reponses`, appelée **toutes les 10 minutes** par le workflow GitHub Actions `.github/workflows/releve-reponses.yml`, avec le même `Authorization: Bearer <CRON_SECRET>` ([ADR-0016](../adr/0016-releve-frequente-github-actions.md)). Elle relève la boîte Gmail puis classe les réponses en attente. Elle est idempotente, comme la tournée.

À configurer une fois dans le dépôt GitHub (Settings → Secrets and variables → Actions) :

| Nom | Type | Valeur |
| --- | --- | --- |
| `CRON_SECRET` | Secret | La même valeur que dans Vercel. |
| `APP_URL` | Variable | L'adresse du site en ligne, sans « / » final. |

GitHub peut retarder une exécution de quelques minutes, et suspend les tâches planifiées après 60 jours sans activité sur le dépôt : elles se réactivent depuis l'onglet Actions.

## Traitements après réponse

La lecture d'un PDF et le classement d'une réponse continuent après la réponse HTTP (`after()`), avec quelques nouvelles tentatives espacées. Ce qui échoue est repris par la tournée.

## Gmail

- Envoi en SMTP (`src/lib/messagerie.ts`) ; garde-fou hors production (`src/lib/email.ts`).
- Relève en IMAP : messages de la dernière semaine adressés à une adresse `+relance-<id>`, ou envoyés depuis l'adresse d'un client connu. Un message déjà enregistré n'est pas relu (identifiant unique). Rattachement à une facture : `src/lib/rattachement-reponse.ts`.

## Telegram

| Route | Rôle |
| --- | --- |
| `POST /api/telegram/liaison` | Utilisateur connecté : renvoie le lien `t.me/<bot>?start=<code signé>` et enregistre le webhook. |
| `DELETE /api/telegram/liaison` | Délie la conversation. |
| `POST /api/telegram/webhook` | Messages du bot : `/start <code>`, `/resume`, boutons « Valider ». Vérifie l'en-tête `X-Telegram-Bot-Api-Secret-Token`. Répond toujours 200 pour éviter les renvois en boucle. |

Le code de liaison et le secret du webhook sont dérivés du jeton du bot par HMAC (`src/lib/telegram.ts`) : aucune variable de plus.

## IA

`src/lib/ia.ts` appelle une API compatible OpenAI. Les réponses sont validées par le code (format, liste fixe de catégories, absence de chiffres dans les textes de relance) avant tout usage.
