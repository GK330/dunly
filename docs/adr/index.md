# Décisions d'architecture (ADR)

Chaque décision structurante est consignée dans un ADR court. Un ADR accepté ne se réécrit pas : une décision qui change donne lieu à un nouvel ADR qui remplace l'ancien. Voir le [modèle et les règles](./modele.md).

| N° | Décision | Statut |
| --- | --- | --- |
| [0001](./0001-consigner-les-decisions.md) | Consigner les décisions d'architecture dans des ADR | Accepté |
| [0002](./0002-nextjs-vercel.md) | Next.js (App Router) hébergé sur Vercel, à Paris | Accepté |
| [0003](./0003-supabase.md) | Supabase pour la base, l'authentification et les fichiers | Accepté |
| [0004](./0004-ia-propose-le-code-decide.md) | L'IA propose, le code décide | Accepté |
| [0005](./0005-resend-pour-les-emails.md) | Resend pour l'envoi des e-mails | Remplacé par 0009 |
| [0006](./0006-file-attente-et-quotas-redis.md) | File d'attente QStash et quotas Redis | Remplacé par 0008 |
| [0007](./0007-paiement-par-carte-stripe.md) | Paiement des factures par carte avec Stripe | Remplacé par 0010 |
| [0008](./0008-pas-de-file-attente.md) | Pas de file d'attente : traitement après réponse et tournée de rattrapage | Accepté |
| [0009](./0009-gmail-boite-unique.md) | Une boîte Gmail unique pour envoyer et lire | Accepté |
| [0010](./0010-usage-interne-fcfa.md) | Usage interne, montants en francs CFA, pas de paiement en ligne | Accepté |
| [0011](./0011-garde-fou-envois.md) | Garde-fou sur les envois d'e-mails hors production | Accepté |
| [0012](./0012-validation-humaine-des-relances.md) | Validation humaine des relances par défaut | Accepté |
| [0013](./0013-cas-usage-injectes.md) | Règles métier dans des cas d'usage à dépendances injectées | Accepté |
| [0014](./0014-acces-equipe-testeurs-invitation.md) | Accès réservé : équipe, comptes de test et code d'invitation | Accepté |
| [0015](./0015-notifications-telegram.md) | Notifications Telegram | Accepté |
| [0016](./0016-releve-frequente-github-actions.md) | Relève des réponses toutes les 10 minutes par GitHub Actions | Accepté |
| [0017](./0017-documentation-dans-le-depot.md) | Documentation dans le dépôt, publiée sur GitHub Pages | Accepté |
| [0018](./0018-echeancier-dans-la-facture.md) | Échéancier rangé dans la facture, échéance en cours calculée | Accepté |
