# ADR-0011 : Garde-fou sur les envois d'e-mails hors production

- **Statut** : Accepté
- **Date** : 2026-10-16

## Contexte

L'application envoie des e-mails à de vrais clients. Un essai lancé depuis un poste de développement, avec la vraie base, pourrait relancer un client par erreur.

## Décision

Hors production, tout e-mail est **redirigé** vers `EMAIL_REDIRECTION`, et **bloqué** si elle n'est pas définie. L'envoi réel depuis un poste demande un choix explicite : `EMAIL_ENVOI_REEL=oui`. Le message redirigé porte en tête l'adresse à laquelle il était destiné.

## Conséquences

- Positives : impossible d'écrire à un client par accident pendant un essai.
- Négatives : une variable de plus à comprendre en local.
