# ADR-0001 : Consigner les décisions d'architecture dans des ADR

- **Statut** : Accepté
- **Date** : 2026-12-17

## Contexte

Dunly a changé plusieurs fois de cap en deux mois : projet d'école avec Resend, Stripe et Redis, puis outil interne d'une entreprise qui facture au Togo, avec Gmail et sans paiement en ligne. Ces choix n'étaient écrits que dans les messages de commit et dans la mémoire des personnes (et des agents d'IA) qui ont travaillé dessus. Un nouvel arrivant, ou un agent qui démarre une session, ne pouvait pas savoir pourquoi le code est comme il est, ni ce qui a déjà été essayé.

## Décision

Chaque décision d'architecture ou de produit structurante est consignée dans un ADR (Architecture Decision Record) court, au format de [modèle](./modele.md), dans `docs/adr/`. Les ADR sont numérotés, datés, et ne sont jamais réécrits : une décision qui change donne lieu à un nouvel ADR qui remplace l'ancien.

Les décisions antérieures à cet ADR ont été reconstituées à partir de l'historique Git (ADR 0002 à 0015), avec la date du commit qui les a introduites.

## Conséquences

- Positives : l'historique des choix est lisible en dix minutes ; un agent peut lire l'index avant de proposer un changement et ne pas refaire une option déjà écartée.
- Négatives : un fichier de plus à écrire pour chaque décision. La cohérence des statuts et des liens est vérifiée automatiquement par `tests/documentation.test.ts`.

## Alternatives écartées

- Wiki externe (Notion) seul : la décision vit loin du code, n'est pas versionnée avec lui et n'est pas lisible par un agent hors connexion.
- Commentaires dans le code : bons pour le « comment », mauvais pour le « pourquoi » d'une décision qui touche dix fichiers.
