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

## Traitements après réponse

La lecture d'un PDF et le classement d'une réponse continuent après la réponse HTTP (`after()`), avec quelques nouvelles tentatives espacées. Ce qui échoue est repris par la tournée.

## Gmail

- Envoi en SMTP (`src/lib/messagerie.ts`) ; garde-fou hors production (`src/lib/email.ts`).
- Relève en IMAP : messages de la dernière semaine, adressés à une adresse `+relance-<id>`. Un message déjà enregistré est ignoré (identifiant unique).

## Telegram

| Route | Rôle |
| --- | --- |
| `POST /api/telegram/liaison` | Utilisateur connecté : renvoie le lien `t.me/<bot>?start=<code signé>` et enregistre le webhook. |
| `DELETE /api/telegram/liaison` | Délie la conversation. |
| `POST /api/telegram/webhook` | Messages du bot : `/start <code>`, `/resume`, boutons « Valider ». Vérifie l'en-tête `X-Telegram-Bot-Api-Secret-Token`. Répond toujours 200 pour éviter les renvois en boucle. |

Le code de liaison et le secret du webhook sont dérivés du jeton du bot par HMAC (`src/lib/telegram.ts`) : aucune variable de plus.

## IA

`src/lib/ia.ts` appelle une API compatible OpenAI. Les réponses sont validées par le code (format, liste fixe de catégories, absence de chiffres dans les textes de relance) avant tout usage.
