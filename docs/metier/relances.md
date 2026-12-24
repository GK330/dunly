# Rappels et relances

## Rappel avant l'échéance

Si l'option est activée dans Paramètres, un rappel part au client **la veille de l'échéance**, avec le RIB de l'entreprise en pièce jointe. Si la tournée n'a pas tourné ce jour-là, il part encore le jour de l'échéance ; après, ce sont les relances qui prennent le relais.

Un seul rappel automatique part par échéance. Si l'échéance de la facture change (échéance suivante d'un paiement en plusieurs fois, report accordé), le rappel déjà envoyé ne compte plus : un nouveau rappel part la veille de la nouvelle échéance.

Pour une facture payée en plusieurs fois, le rappel annonce le rang de l'échéance (« échéance 2 sur 3 ») et le montant à régler pour elle ; les relances portent sur l'échéance en cours, et leur récapitulatif ajoute la part échue à ce jour.

## Les trois niveaux de relance

| Niveau | Ton | À partir de |
| --- | --- | --- |
| 1 | Rappel courtois | J+3 après l'échéance |
| 2 | Relance ferme | J+15 |
| 3 | Relance avec rappel des pénalités | J+30 |

Règles de progression :

1. La **première relance est toujours courtoise**, même si la facture a déjà 40 jours de retard.
2. On monte **d'un niveau à chaque envoi**, sans dépasser le niveau dû au retard.
3. Jamais deux relances d'une même facture à moins de **7 jours** d'intervalle.
4. Une seule relance active par niveau et par facture.

## Préparation et validation

1. La tournée quotidienne prépare la relance ; l'IA rédige le texte, le code insère montant, numéro et dates ([ADR-0004](../adr/0004-ia-propose-le-code-decide.md)).
2. L'utilisateur est prévenu (e-mail, et Telegram s'il est relié) dès qu'elle est prête, ou la veille de sa date d'envoi.
3. **Par défaut, elle ne part que validée** ([ADR-0012](../adr/0012-validation-humaine-des-relances.md)). Si la validation est désactivée dans Paramètres, elle part seule à sa date.
4. La facture d'origine en PDF est jointe par défaut ; d'autres pièces peuvent être ajoutées.

Une relance passe par les statuts : À valider → Validée → Envoyée, ou Annulée.

## Ce qui arrête les relances

- La facture est payée : les relances en attente sont annulées.
- L'utilisateur clique sur « Arrêter les relances » (il peut les reprendre).
- Une réponse du client met les relances en pause ou les arrête (voir [Réponses des clients](./reponses-clients.md)).

## Relance par WhatsApp

L'application prépare le message et ouvre WhatsApp sur la conversation du client ; l'utilisateur l'envoie lui-même, puis marque la relance comme envoyée.
