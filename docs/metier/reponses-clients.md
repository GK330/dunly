# Réponses des clients

## Ce qui est relevé

Chaque relance part avec une adresse de réponse propre (`nom+relance-<id>@gmail.com`). Quand le client clique sur « Répondre », sa réponse arrive dans la boîte de l'entreprise et se rattache à la bonne facture ([ADR-0009](../adr/0009-gmail-boite-unique.md)).

La boîte est relevée par la tournée du matin, ou à la demande avec « Relever les réponses maintenant ». Une évolution est proposée pour relever toutes les 10 minutes et accepter tout e-mail d'un client connu ([ADR-0016](../adr/0016-releve-frequente-github-actions.md), statut « Proposé »).

## Classement

L'IA range chaque réponse dans une **liste fixe** de catégories. Les actions sont décidées par le code, jamais par l'IA :

| Catégorie | Action automatique | Notification |
| --- | --- | --- |
| Promesse de paiement | Relances en pause jusqu'à la date promise + 2 jours ; sans date, pause de 7 jours. | Non |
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
