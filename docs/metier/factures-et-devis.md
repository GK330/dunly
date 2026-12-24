# Factures et devis

## Trois façons d'avoir une facture

1. **Créer une facture** dans l'application : client, lignes (au plus 30), échéance. Le PDF est fabriqué par l'application, avec le logo et les coordonnées de l'entreprise.
2. **Transformer un devis accepté** en facture.
3. **Enregistrer une facture existante** en déposant son PDF : l'IA lit le client, le numéro, le montant et l'échéance ; le code vérifie chaque champ ; l'utilisateur corrige et valide. Une lecture complète et sûre peut être validée sans attendre.

Sans échéance sur la facture, l'échéance est fixée à 30 jours après l'émission.

## Paiement en plusieurs fois

Une facture peut se payer en **2 à 12 échéances**, chacune avec sa date et son montant ([ADR-0018](../adr/0018-echeancier-dans-la-facture.md)) :

1. Les dates se suivent, sans doublon ; la première n'est pas avant la date d'émission.
2. La somme des échéances est exactement le montant TTC. « Répartir en parts égales » arrondit au franc, le reste va à la dernière échéance.
3. Les paiements couvrent les échéances **dans l'ordre**. L'**échéance en cours** est la première qui n'est pas entièrement couverte : c'est elle qui fait foi pour le statut, le rappel et les relances.
4. Quand un paiement solde l'échéance en cours, la suivante devient l'échéance en cours ; si ce paiement est supprimé, l'échéance précédente redevient l'échéance en cours.
5. Le PDF d'une facture créée dans l'application liste les échéances, et l'e-mail d'envoi les rappelle.

## Numérotation

| Document | Format | Règle |
| --- | --- | --- |
| Facture | `FAC-2026-001` | Numéro suivant le plus grand de l'année d'émission. |
| Devis | `DEV-2026-001` | Idem. |
| Reçu | `R-2026-0001` | Numérotation continue par année. |

Deux créations simultanées ne peuvent pas obtenir le même numéro : en cas de collision, le suivant est essayé.

## Montants

Tous les montants sont en francs CFA, **sans centimes** : chaque ligne est arrondie au franc, les totaux sont calculés en entiers. Montant maximal d'une facture : un milliard de FCFA.

## Statuts d'une facture

| Statut affiché | Condition |
| --- | --- |
| À vérifier | Facture déposée dont la lecture n'est pas encore validée (brouillon). |
| En attente | Non soldée, échéance (en cours) non passée. |
| En retard | Non soldée, échéance (en cours) passée. |
| Payée | Soldée. |

## Statuts d'un devis

| Statut | Signification |
| --- | --- |
| À envoyer | Créé, pas encore envoyé. |
| Envoyé | En attente de la réponse du client. Passé sa date de validité, il est signalé comme expiré. |
| Accepté | Peut être transformé en facture. |
| Refusé | Peut être rouvert. |

## Envoi

Factures et devis partent par e-mail avec le PDF en pièce jointe, rédigés comme une personne l'écrirait (un message anonyme part en indésirable). Ils peuvent aussi être présentés par WhatsApp : l'application prépare le message, **l'utilisateur l'envoie lui-même** ; rien ne part automatiquement sur WhatsApp.
