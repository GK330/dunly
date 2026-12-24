# Paiements, reçus, dépenses et tableau de bord

## Paiements

- Un paiement est **toujours saisi par l'utilisateur** : il n'y a pas de paiement en ligne ([ADR-0010](../adr/0010-usage-interne-fcfa.md)).
- Une facture peut être réglée **en plusieurs fois** (acomptes), avec ou sans échéancier convenu à l'avance ([Factures et devis](./factures-et-devis.md#paiement-en-plusieurs-fois)). Elle est soldée quand la somme des paiements atteint son montant.
- Modes de paiement : Virement bancaire, Espèces, Mobile money, Chèque, Carte bancaire, Autre.
- Pour chaque paiement, un **reçu** PDF numéroté peut être envoyé au client, après aperçu.

## Dépenses et versements

Les dépenses de l'entreprise sont classées : Prestataire, sous-traitant ; Site, nom de domaine, logiciels ; Matériel ; Publicité, communication ; Déplacements ; Frais bancaires et administratifs ; Autre dépense.

Le **Versement personnel** (ce que le dirigeant se verse) est saisi au même endroit, mais ce n'est pas une dépense de l'entreprise : il est déduit de ce qui reste à se verser.

Une dépense payée en euros est convertie en francs CFA à la parité fixe : **1 € = 655,957 FCFA**.

## Le ticket du mois

| Ligne | Calcul |
| --- | --- |
| Encaissé | Paiements reçus dans le mois, acomptes compris. |
| Dépenses | Dépenses du mois, hors versements personnels. |
| À mettre de côté | Encaissé × taux de cotisations (24,6 % par défaut, modifiable dans Paramètres), calculé paiement par paiement. |
| Tu peux te verser | Encaissé − dépenses − à mettre de côté, jamais négatif. |
| Reste à te verser | Tu peux te verser − versements déjà faits dans le mois. |

## Indicateurs

- **En attente** et **en retard** : ce qui reste dû sur chaque facture non soldée, selon son échéance. Pour une facture payée en plusieurs fois, seule la part des échéances passées compte en retard ; le reste compte en attente.
- Historique mensuel, bilan de l'année, répartition des dépenses par catégorie.

## Export comptable

Les revenus et les dépenses d'une année s'exportent en CSV lisible par Excel (point-virgule, virgule décimale). Une cellule qui commence par `=`, `+`, `-` ou `@` est neutralisée pour qu'Excel ne l'exécute pas comme une formule.
