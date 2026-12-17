# ADR-0015 : Notifications Telegram

- **Statut** : Accepté
- **Date** : 2026-12-17

## Contexte

L'utilisateur doit savoir vite qu'un client a répondu ou qu'une relance attend sa validation. Les e-mails de notification se perdent dans la boîte, et les comptes de test n'en reçoivent pas. Il fallait un canal sur le téléphone, gratuit : les SMS et WhatsApp Business sont payants ; l'API des bots Telegram est gratuite.

## Décision

1. **Un seul bot** pour l'application (`TELEGRAM_BOT_TOKEN`). Chaque compte relie sa propre conversation depuis Paramètres.
2. La liaison passe par un lien `t.me/<bot>?start=<code>` : le code contient l'identifiant du compte et une expiration (30 minutes), **signés** (HMAC dérivé du jeton). Un code modifié ou expiré est refusé.
3. Le numéro de conversation est rangé dans les métadonnées du compte réservées au serveur (`app_metadata.telegram`) : **aucune migration SQL**.
4. Le webhook `/api/telegram/webhook` n'accepte que les appels portant le secret dérivé du jeton.
5. Messages envoyés : réponse d'un client, relance prête (avec un bouton « Valider »), point du matin, commande `/resume`. L'e-mail de notification reste envoyé en parallèle ; un échec Telegram ne bloque jamais l'e-mail.

## Conséquences

- Positives : notification instantanée et gratuite ; valider une relance sans ouvrir l'application.
- Positives : les comptes de test ont enfin un canal de notification.
- Négatives : Telegram ne peut joindre que le site en ligne : la liaison ne s'essaie pas en local.
- Négatives : l'adresse du webhook dépend de `APP_URL` ; si elle est absente, le webhook n'est pas enregistré.

## Alternatives écartées

- WhatsApp Business API : payante et soumise à validation.
- Notifications web push : peu fiables sur iPhone sans installer l'application.
- Une table SQL des liaisons : une migration de plus pour une seule information par compte.
