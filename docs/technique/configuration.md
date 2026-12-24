# Configuration

Les variables sont listées dans `.env.example`. En local, copiez-le en `.env.local` ; en ligne, renseignez-les dans Vercel (Settings → Environment Variables), puis redéployez. Le test `tests/documentation.test.ts` vérifie que chaque variable de `.env.example` est décrite ici, et que chaque variable lue par le code figure dans `.env.example`.

| Variable | Obligatoire | Rôle |
| --- | --- | --- |
| `AI_BASE_URL` | Oui | Adresse de l'API d'IA compatible OpenAI (Groq par défaut). |
| `AI_API_KEY` | Oui | Clé de l'API d'IA. Secrète. |
| `AI_MODEL` | Oui | Nom du modèle. |
| `NEXT_PUBLIC_SUPABASE_URL` | Oui | Adresse du projet Supabase. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Oui | Clé publique Supabase (soumise à la RLS). |
| `SUPABASE_SECRET_KEY` | Oui | Clé administrateur, ignore la RLS. Secrète, serveur uniquement. |
| `APP_URL` | Oui | Adresse publique du site (`https://…`). Sert aux liens des e-mails et à l'enregistrement du webhook Telegram. |
| `EMAILS_AUTORISES` | Recommandée | Adresses de l'équipe, séparées par des virgules. Vide : tout compte a les droits de l'équipe. |
| `EMAILS_TESTEURS` | Non | Adresses de testeurs explicites (en plus des comptes hors équipe). |
| `CODE_INVITATION` | Oui en ligne | Phrase à saisir pour créer un compte. La changer ferme les inscriptions. |
| `CRON_SECRET` | Oui | Secret joint par Vercel à l'appel de la tournée, et par GitHub Actions à celui de la relève. Longue chaîne aléatoire. À recopier dans les secrets du dépôt GitHub. |
| `GMAIL_ADRESSE` | Oui | Boîte Gmail d'envoi et de relève. |
| `GMAIL_MOT_DE_PASSE` | Oui | Mot de passe d'application Google (16 lettres). Secret. |
| `EMAIL_NOM_EXPEDITEUR` | Non | Nom affiché comme expéditeur. |
| `EMAIL_REDIRECTION` | Hors production | Toutes les adresses de destination sont remplacées par celle-ci ([ADR-0011](../adr/0011-garde-fou-envois.md)). |
| `EMAIL_ENVOI_REEL` | Non | `oui` autorise l'envoi réel depuis un poste de développement. |
| `TELEGRAM_BOT_TOKEN` | Non | Jeton du bot créé avec @BotFather. Sans lui, la section Telegram est désactivée. Secret. |

## Boîte Gmail

1. Activer la validation en deux étapes sur le compte Google.
2. Créer un mot de passe d'application sur https://myaccount.google.com/apppasswords.
3. Mettre l'adresse dans `GMAIL_ADRESSE` et les 16 lettres dans `GMAIL_MOT_DE_PASSE`.

## Bot Telegram

1. Dans Telegram, écrire à `@BotFather`, envoyer `/newbot`, choisir un nom.
2. Mettre le jeton dans `TELEGRAM_BOT_TOKEN` (jamais dans le code ni dans une conversation).
3. Le webhook est enregistré automatiquement la première fois qu'un utilisateur clique sur « Relier Telegram » sur le site en ligne, à condition que `APP_URL` commence par `https://`.
