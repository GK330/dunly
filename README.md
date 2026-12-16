# Dunly

Outil interne de suivi des factures et de relance des impayés. Né comme projet d'école, il est en cours d'adaptation pour un usage en entreprise : un seul compte, pas de vitrine, pas de paiement en ligne.

## Ce que fait l'application

1. Les factures sont déposées en PDF (ou saisies à la main). L'IA lit le client, le numéro, le montant et l'échéance, et le code vérifie chaque champ.
2. Quand une facture a 3 jours de retard, une relance est préparée et un e-mail prévient l'utilisateur. Il la relit, y joint des documents s'il le souhaite (la facture d'origine en PDF est jointe par défaut) et l'envoie avec « Valider et envoyer maintenant ».
3. Les relances suivantes (J+15 et J+30) sont préparées chaque jour par la tournée quotidienne. Par défaut, aucune ne part sans validation.
4. Quand un client répond à une relance, la réponse est lue dans la boîte Gmail et l'IA la classe (promesse de paiement, déjà payé, contestation, demande de délai, autre) et les relances se mettent en pause ou s'arrêtent.
5. Quand une facture est marquée payée, un reçu de paiement numéroté (PDF) peut être envoyé au client, après aperçu.
6. Le tableau de bord montre ce qui est encaissé, en attente et en retard.

Les montants sont en francs CFA. Tous les e-mails (relances, reçus, notifications) partent de la boîte Gmail de l'entreprise.

L'IA ne décide jamais seule : elle n'écrit que le texte des relances, les montants, numéros et dates viennent de la base par des balises (`{{montant}}`…), et un texte qui contient un chiffre, une date ou un lien est remplacé par un modèle fixe.

## Services

| Service | Rôle |
| --- | --- |
| Vercel | Hébergement, et tâche planifiée quotidienne (`vercel.json`) pour la tournée des relances |
| Supabase | Base de données (Row Level Security sur toutes les tables), connexion par lien magique, stockage privé des PDF, temps réel |
| Groq | Modèle d'IA (toute API compatible OpenAI convient : `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`) |
| Gmail | Envoi des e-mails (SMTP) et lecture des réponses des clients (IMAP), avec un mot de passe d'application |

Il n'y a pas de file d'attente : la lecture d'un PDF et le classement d'une réponse se poursuivent après la réponse HTTP (`after()` de Next.js), avec quelques nouvelles tentatives. Ce qui resterait en plan (relance sans texte, réponse non classée, envoi échoué) est repris par la tournée du lendemain.

## Base de données

Scripts à exécuter dans l'ordre dans le SQL Editor de Supabase :

1. `supabase/0001_socle.sql`
2. `supabase/0002_fonctionnalites.sql`
3. `supabase/0003_usage_perso.sql` (facultatif : retire les colonnes du paiement par carte)
4. `supabase/0004_gmail_recus.sql` (obligatoire : réponses des clients, reçus et pièces jointes)
5. `supabase/0005_depenses.sql` (obligatoire : dépenses de l'entreprise et versements personnels)
6. `supabase/0006_factures_devis_whatsapp.sql` (obligatoire : factures créées dans l'application, devis, téléphone des clients)
7. `supabase/0007_rappel_echeance_rib.sql` (obligatoire : rappel au client la veille de l'échéance, RIB de l'entreprise)

## Configuration

Les variables sont listées dans `.env.example`. Points d'attention :

- `EMAILS_AUTORISES` : adresses autorisées à utiliser l'application. À compléter par la désactivation des inscriptions dans Supabase (Authentication → Sign In / Providers).
- `CRON_SECRET` : une longue chaîne aléatoire. Vercel la joint à l'appel de la tournée ; sans elle, la tournée est refusée.
- `GMAIL_ADRESSE` et `GMAIL_MOT_DE_PASSE` : boîte d'envoi (voir ci-dessous).
- `EMAIL_ENVOI_REEL=oui` : autorise l'envoi réel aux clients hors production (depuis sa machine). Sans elle, `EMAIL_REDIRECTION` est obligatoire hors production.
- `EMAIL_REDIRECTION` : obligatoire hors production, tous les e-mails partent alors vers cette adresse. En production, la laisser vide pour que les e-mails atteignent les vrais destinataires.

## Boîte Gmail

1. Sur le compte Google de l'entreprise, activer la validation en deux étapes (https://myaccount.google.com/security).
2. Créer un mot de passe d'application sur https://myaccount.google.com/apppasswords : Google affiche 16 lettres, une seule fois.
3. Mettre l'adresse dans `GMAIL_ADRESSE` et les 16 lettres dans `GMAIL_MOT_DE_PASSE`.

Chaque relance part avec une adresse de réponse qui lui est propre (`nom+relance-<id>@gmail.com`) : quand le client clique sur « Répondre », sa réponse arrive dans la même boîte et se rattache à la bonne facture. La boîte est relevée une fois par jour par la tournée, ou à la demande depuis la page Réponses.

## Lancer en local

Node.js 22 ou plus.

```powershell
npm install
Copy-Item .env.example .env.local   # puis remplir les valeurs
npm run dev
```

La tournée quotidienne se déclenche à la main :

```powershell
curl.exe -H "Authorization: Bearer <CRON_SECRET>" http://localhost:3000/api/jobs/relances-quotidiennes
```

Vérifications avant de pousser (les mêmes que Vercel) :

```powershell
npm run lint; if ($?) { npm run typecheck }; if ($?) { npm test }
```

## Reste à faire

- Lire les factures scannées (images et PDF sans texte).
- Générer les factures dans l'application (lignes, numérotation, PDF).
- Gérer les paiements en plusieurs fois (aujourd'hui : un paiement et un reçu par facture).
- Les dates sont calculées à l'heure de Paris (une à deux heures d'écart avec Lomé).
