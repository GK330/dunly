# Réponses des clients

## Ce qui est relevé

La boîte Gmail de l'entreprise est relevée **toutes les 10 minutes**, par la tournée du matin, et à la demande avec « Relever les réponses maintenant » ([ADR-0016](../adr/0016-releve-frequente-github-actions.md)). Chaque relève relit les e-mails des **7 derniers jours** ; un e-mail déjà enregistré n'est pas repris.

Un e-mail est rattaché à une facture ainsi :

1. **Réponse à une relance** : chaque relance part avec une adresse de réponse propre (`nom+relance-<id>@gmail.com`) ; la réponse va à la facture de cette relance ([ADR-0009](../adr/0009-gmail-boite-unique.md)).
2. **Tout autre e-mail venant de l'adresse d'un client connu** (réponse à une facture, à un rappel, à un reçu, ou e-mail écrit hors de Dunly) : la facture dont le numéro est cité dans le sujet, sinon la dernière facture non payée du client, sinon sa dernière facture.
3. Un e-mail d'une adresse qui n'est pas celle d'un client, ou d'un client sans facture, est ignoré.

## Classement

L'IA range chaque réponse dans une **liste fixe** de catégories. Les actions sont décidées par le code, jamais par l'IA :

| Catégorie | Action automatique | Notification |
| --- | --- | --- |
| Promesse de paiement | Relances en pause jusqu'à la date promise + 2 jours ; sans date, pause de 7 jours. | Oui |
| Dit avoir déjà payé | Relances en pause 14 jours. L'utilisateur vérifie et marque lui-même la facture payée. | Oui |
| Contestation | Relances arrêtées. | Oui |
| Demande de délai | Aucune : l'utilisateur décide. | Oui |
| Autre | Aucune : réponse à lire. | Oui |

Règles :

1. **Une facture n'est jamais marquée payée automatiquement**, même si le client affirme avoir payé.
2. Une pause ou un arrêt annule les relances en attente ; la tournée en recrée après la pause.
3. Une promesse datée de plus de six mois n'est pas crédible : la date est ignorée.
4. L'utilisateur peut corriger la catégorie.
5. Si l'IA est indisponible, la réponse est classée « Autre » : l'utilisateur décide.
