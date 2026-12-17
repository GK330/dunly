# ADR-0004 : L'IA propose, le code décide

- **Statut** : Accepté
- **Date** : 2026-10-23

## Contexte

L'IA sert à trois choses : lire une facture PDF, rédiger le texte d'une relance, classer la réponse d'un client. Un modèle de langage peut se tromper ou inventer (un montant, une date, un lien) ; or ces messages partent chez de vrais clients et touchent à de l'argent.

## Décision

L'IA ne prend aucune décision et n'écrit aucune donnée chiffrée :

1. **Lecture de facture** : chaque champ renvoyé est vérifié par le code ; un champ invalide devient vide et l'utilisateur le corrige.
2. **Rédaction des relances** : l'IA n'écrit que le texte. Montants, numéros et dates sont insérés par le code via des balises (`{{montant}}`…). Un texte qui contient un chiffre, une date ou un lien est rejeté et remplacé par un modèle fixe.
3. **Classement des réponses** : l'IA choisit dans une **liste fixe** de catégories. Les actions qui en découlent (pause, arrêt des relances) sont écrites dans le code (`actionPourCategorie`). **Une facture n'est jamais marquée payée automatiquement.**
4. Le contenu d'un e-mail de client est traité comme une donnée, placé entre des délimiteurs aléatoires (protection contre l'injection d'instructions).

Le fournisseur est interchangeable : toute API compatible OpenAI (`AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`).

## Conséquences

- Positives : une erreur de l'IA ne peut ni envoyer un faux montant, ni solder une facture.
- Négatives : les textes sont parfois moins naturels (modèle fixe de repli).

## Alternatives écartées

- Laisser l'IA rédiger le message complet : risque d'un montant ou d'une date inventés envoyés au client.
