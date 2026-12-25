# Notifications

L'utilisateur est prévenu sur deux canaux : par **e-mail** (équipe uniquement) et sur **Telegram** s'il a relié son compte ([ADR-0015](../adr/0015-notifications-telegram.md)).

| Évènement | Contenu | Action possible depuis Telegram |
| --- | --- | --- |
| Relance prête ou prévue | Facture, client, montant, niveau, aperçu du message | Bouton « Valider » (et envoi immédiat si la date est atteinte) |
| Réponse d'un client | Client, facture, catégorie proposée, action appliquée | Liens vers la réponse et la facture |
| Point du matin | Factures en retard, relances à valider, échéances du jour, échéances des 7 jours suivants, encaissé du mois | Liens vers le tableau de bord et les relances |

Règles :

1. Le **point du matin** n'est envoyé que s'il y a quelque chose à signaler, une seule fois par jour, et **seulement s'il a changé** depuis le dernier point envoyé : un point identique à celui de la veille n'est pas renvoyé.
2. La commande `/resume` envoyée au bot donne le point à tout moment.
3. Un échec d'envoi Telegram n'empêche jamais l'e-mail, et inversement.
4. Un compte de test ne reçoit pas d'e-mail : Telegram est son seul canal.
5. Le lien de liaison est valable 30 minutes.
