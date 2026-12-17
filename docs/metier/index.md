# Spécification métier

Ce que fait Dunly et selon quelles règles, indépendamment de la technique. Chaque règle chiffrée de ces pages est vérifiée contre le code par `tests/documentation.test.ts` : si le code change, le test échoue tant que la page n'est pas mise à jour.

## Le problème

Une petite entreprise facture des clients au Togo. Les retards de paiement sont fréquents, et relancer prend du temps et de la diplomatie. Le dirigeant doit aussi savoir, chaque mois, combien il peut se verser sans mettre l'entreprise en difficulté.

## Les acteurs

| Acteur | Rôle |
| --- | --- |
| Utilisateur (le dirigeant) | Crée les devis et les factures, valide les relances, enregistre les paiements et les dépenses. |
| Client | Reçoit devis, factures, rappels, relances et reçus par e-mail (ou WhatsApp, envoyé par l'utilisateur). Répond par e-mail. |
| Bêta-testeur | Utilise un compte séparé, sans envoi d'e-mail (voir [Accès et comptes](./acces-et-comptes.md)). |
| IA | Lit les PDF, rédige les textes de relance, classe les réponses. Elle ne décide jamais seule ([ADR-0004](../adr/0004-ia-propose-le-code-decide.md)). |

## Le parcours d'une facture

1. Un **devis** est envoyé, puis accepté et transformé en facture (ou la facture est créée directement, ou une facture existante est déposée en PDF).
2. La **facture** est envoyée au client. La veille de l'échéance, un **rappel** peut partir avec le RIB.
3. Après l'échéance, des **relances** de plus en plus fermes sont préparées ; l'utilisateur les valide.
4. Le client **répond** : sa réponse est classée et les relances se mettent en pause ou s'arrêtent.
5. Le **paiement** est enregistré (en une ou plusieurs fois) ; un **reçu** numéroté peut être envoyé.
6. Le **tableau de bord** montre ce qui est encaissé, ce qu'il faut mettre de côté et ce que le dirigeant peut se verser.

## Pages de la spécification

- [Factures et devis](./factures-et-devis.md)
- [Paiements, reçus, dépenses et tableau de bord](./paiements-et-tableau-de-bord.md)
- [Rappels et relances](./relances.md)
- [Réponses des clients](./reponses-clients.md)
- [Notifications](./notifications.md)
- [Accès et comptes](./acces-et-comptes.md)
- [Glossaire](./glossaire.md)
