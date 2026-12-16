# Analyse « clean code » du projet

Ce document relève les endroits où le code ne respecte pas quatre règles, et propose une correction pour chacun.

Les quatre règles :

1. **Nommage** : une variable ou une classe porte un nom (ce qu'elle est), une fonction porte un verbe (ce qu'elle fait).
2. **Taille** : une fonction ou une classe est courte et ne fait qu'une chose.
3. **Commentaires** : peu de commentaires ; le code s'explique par ses noms.
4. **Arguments** : 2 ou 3 arguments au maximum par fonction.

## Méthode

Les chiffres viennent d'un script qui lit tout `src/` avec le compilateur TypeScript : 139 fichiers, 14 916 lignes, 379 fonctions nommées.

Deux dossiers sont exclus des constats : `src/components/kokonutui/` et `src/components/reactbits/`. Ce sont des composants copiés de bibliothèques, pas du code écrit pour le projet.

Rien n'a été modifié dans le code : ce document est une analyse et une liste de propositions.

## Résumé

| Règle | Verdict | Chiffre clé |
| --- | --- | --- |
| Nommage | Partiellement respectée | environ 40 fonctions nommées par un nom au lieu d'un verbe ; environ 55 variables d'une seule lettre |
| Taille | **Non respectée** | 60 fonctions de plus de 50 lignes, dont 29 de plus de 100 |
| Commentaires | Plutôt respectée | 548 lignes de commentaires, soit 3,7 % du code (10 % dans `src/lib`) |
| Arguments | Presque respectée | 7 fonctions du projet à 4 ou 5 arguments ; 32 à 3 arguments |

Le problème principal est la taille des fonctions. Les trois autres règles sont des corrections locales.

## 1. Nommage

### Noms : ce qui est respecté

- Les noms sont en français, complets et cohérents dans tout le projet : `calculerReglement`, `envoyerRelance`, `composerEmailFacture`, `estJourDuRappel`.
- Les fonctions qui répondent oui ou non commencent par `est` : `estUuid`, `estExpire`, `estRelancable`.
- Les 4 classes sont des noms : `ErreurIA`, `ErreurMessagerie`, `ErreurValidation`, `ErreurDefinitive`.

Remarque : la consigne indique « classes (verbe) ». La convention habituelle est l'inverse : une classe est un nom, une fonction est un verbe. Le projet suit la convention habituelle.

### Fonctions nommées par un nom au lieu d'un verbe

| Fonction actuelle | Fichier | Nom proposé |
| --- | --- | --- |
| `identifiants` | `src/app/api/clients/[id]/message/route.ts` | `lireIdentifiants` |
| `texteObligatoire`, `texteLimite`, `texteFacultatif` | `src/lib/validation.ts:14`, `src/app/api/parametres/route.ts:6`, `src/app/api/clients/[id]/message/redaction/route.ts:23` | `lireTexteObligatoire`, `lireTexteLimite`, `lireTexteFacultatif` |
| `texte` | `src/lib/extraction.ts:55` | `lireTexte` |
| `bilanClient` | `src/lib/fiche-client.ts:28` | `calculerBilanClient` |
| `historiqueMensuel`, `bilanAnnuel`, `depensesParCategorie`, `repartitionParPaiement` | `src/lib/tableau-de-bord.ts` | `calculerHistoriqueMensuel`, `calculerBilanAnnuel`, `regrouperDepensesParCategorie`, `repartirParPaiement` |
| `numeroAutomatique`, `pdfDuDocument` | `src/lib/documents.ts:87`, `:106` | `attribuerNumero`, `genererPdfDuDocument` |
| `donneesDuRecu`, `dernierNumeroRecu` | `src/lib/recu-serveur.ts` | `rassemblerDonneesDuRecu`, `chercherDernierNumeroRecu` |
| `niveauDu`, `niveauAPreparer`, `scoreDeRisque` | `src/lib/relances.ts` | `determinerNiveauDu`, `determinerNiveauAPreparer`, `calculerScoreDeRisque` |
| `joursEntre`, `joursDeRetard`, `statutAffiche` | `src/lib/facture.ts` | `compterJoursEntre`, `compterJoursDeRetard`, `determinerStatutAffiche` |
| `totalLigne`, `totalLignes`, `numeroSuivant` | `src/lib/lignes.ts` | `calculerTotalLigne`, `calculerTotalLignes`, `calculerNumeroSuivant` |
| `nombres`, `nombresInconnus` | `src/lib/message-libre.ts` | `extraireNombres`, `trouverNombresInconnus` |
| `lienWhatsApp`, `messageWhatsAppDevis`, `messageWhatsAppFacture` | `src/lib/whatsapp.ts`, `src/lib/devis.ts`, `src/lib/envoi-facture.ts` | `construireLienWhatsApp`, `composerMessageWhatsAppDevis`, `composerMessageWhatsAppFacture` |
| `extension`, `cellule`, `abscisse` | `src/lib/taches/envoyer-rappels.ts:43`, `src/lib/export-comptable.ts`, `src/components/GraphiquesTableauDeBord.tsx` | `choisirExtension`, `formaterCellule`, `calculerAbscisse` |

### Noms trop vagues

| Nom | Où | Problème | Proposition |
| --- | --- | --- | --- |
| `nettoyer` | `src/lib/recu-pdf.ts:19` | ne dit pas ce qui est nettoyé | `remplacerCaracteresInconnus` |
| `identifiants` (booléen) | `src/lib/messagerie.ts:116` | un booléen qui porte un nom de liste | `estErreurIdentifiants` |
| `telecharger` | `src/lib/charger-pieces-jointes.ts:7` et `src/lib/taches/envoyer-rappels.ts:37` | deux fonctions identiques dans deux fichiers | une seule fonction `telechargerFichier` partagée |
| `cn` | `src/lib/utils.ts` | abréviation | `fusionnerClasses` (nom imposé par la bibliothèque d'interface : à laisser si elle est régénérée) |
| `charge` | `src/app/api/clients/[id]/message/route.ts:108` | on lit « chargé » ou « une charge » | `paiementCharge` |
| `donnees` | 16 composants (`const donnees = await reponse.json()`) | ne dit pas ce que contient la réponse | `reponseApi` ou le nom du contenu (`clientCree`, `erreurApi`) |
| `data`, `error` | appels Supabase (ex. `src/lib/taches/envoyer-rappels.ts:72`) | anglais et générique | renommer à la lecture : `const { data: factures, error: erreurLecture }` |
| `du` | `src/lib/relances.ts:51` | deux lettres, ambigu | `niveauDu` |

### Noms fourre-tout

Recherche faite sur les mots `service`, `handler`, `manager`, `helper`, `util`, `gestion`, `process` dans les noms de fichiers, de fonctions, de types et de variables.

Résultat : aucun `service`, `handler` ou `manager` dans le code du projet. Il reste quatre cas :

| Nom | Où | Problème | Proposition |
| --- | --- | --- | --- |
| `utils.ts` | `src/lib/utils.ts` | fichier fourre-tout par son nom (il ne contient que `cn`) | `src/lib/classes-css.ts` |
| `traiterReponse` | `src/lib/taches/traiter-reponse.ts:17` | « traiter » ne dit pas ce qui est fait (classer, appliquer l'action, notifier) | `classerEtAppliquerReponse`, ou trois fonctions après découpage |
| `Options` | `src/lib/taches/envoyer-rappels.ts:30` | type générique | `FiltreRappels` |
| `Contexte` | 10 routes (ex. `src/app/api/factures/[id]/route.ts:8`) | même type recopié 10 fois sous un nom générique | un seul type partagé `ParametresRoute` |

Acceptés tels quels : `Props` dans 11 composants (convention React) et `POST`, `GET`, `PATCH`, `PUT`, `DELETE` (noms imposés par Next.js).

### Variables d'une seule lettre

Environ 55 hors gestionnaires d'événements. Les plus fréquentes :

| Lettre | Où | Proposition |
| --- | --- | --- |
| `f` | `src/app/tableau-de-bord/page.tsx:102-131`, `src/app/factures/page.tsx:34`, `src/lib/tournee-relances.ts:63` | `facture` |
| `r` | `src/lib/tournee-relances.ts:78-87`, `:181` | `relance` |
| `a`, `b` | tris dans `src/lib/tableau-de-bord.ts:152`, `:252`, `src/lib/export-comptable.ts:65` | `premier`, `second` ou le nom métier (`paiementA`, `paiementB`) |
| `d`, `m`, `t`, `p` | `src/lib/export-comptable.ts:71`, `src/components/GraphiquesTableauDeBord.tsx:76`, `:233`, `src/lib/recu-serveur.ts:49` | `depense`, `mois`, `totalCategorie`, `paiement` |
| `e` | 61 gestionnaires d'événements dans les formulaires | `evenement` (usage courant en React : priorité basse) |

Acceptables tels quels : `x` et `y` pour des coordonnées dans les PDF, `i` pour un indice de boucle.

## 2. Taille des fonctions et des fichiers

C'est la règle la moins respectée.

| Seuil | Nombre de fonctions |
| --- | --- |
| plus de 20 lignes | 159 sur 379 |
| plus de 50 lignes | 60 |
| plus de 100 lignes | 29 (dont 3 dans les bibliothèques copiées) |

### Pages et composants : une seule fonction fait tout

| Fonction | Fichier | Lignes | Ce qu'elle fait en même temps |
| --- | --- | --- | --- |
| `DetailFacture` | `src/app/factures/[id]/page.tsx:44` | 457 | lit la base, calcule le règlement, affiche l'en-tête, les lignes, les paiements, les relances |
| `FormulaireMessage` | `src/components/FormulaireMessage.tsx:30` | 329 | état du formulaire, appel à l'assistant, choix des pièces jointes, envoi, affichage |
| `EditeurDocument` | `src/components/EditeurDocument.tsx:53` | 313 | état des lignes, calcul des totaux, enregistrement, affichage |
| `TableauDeBord` | `src/app/tableau-de-bord/page.tsx:71` | 299 | 4 lectures en base, calculs, indicateurs, ticket, graphiques, liste des retards |
| `DetailClient` | `src/app/clients/[id]/page.tsx:44` | 219 | lectures, bilan, liste des factures, liste des échanges |
| `DetailDevis` | `src/app/devis/[id]/page.tsx:18` | 218 | lecture, statut, affichage, actions |
| `EditeurRelance` | `src/components/EditeurRelance.tsx:60` | 212 | édition, vérification, enregistrement, envoi |
| `FormulaireParametres` | `src/components/FormulaireParametres.tsx:20` | 184 | tous les réglages dans un seul formulaire |

**Proposition.** Appliquer le même découpage à chaque page :

1. Une fonction `charger…` qui fait les lectures en base et rend un objet (ex. `chargerDetailFacture(supabase, id)`).
2. Un composant par bloc visible (ex. `EnTeteFacture`, `LignesFacture`, `HistoriqueRelances`, `TicketDuMois`, `ListeRetards`).
3. La page ne garde que l'assemblage : charger, puis afficher les blocs. Elle tient alors en 30 à 50 lignes.

Pour les formulaires, sortir l'état et les appels réseau dans un hook (ex. `useFormulaireMessage`) : le composant ne garde que l'affichage.

### Routes et tâches : validation, base, fichiers et e-mail mélangés

| Fonction | Fichier | Lignes | Découpage proposé |
| --- | --- | --- | --- |
| `POST` | `src/app/api/clients/[id]/message/route.ts:33` | 164 | `joindreFactures`, `joindreRecus`, `joindreRib`, `joindreFichiersAjoutes`, `verifierTailleTotale`, puis `envoyerMessageLibre` |
| `genererPdfDocument` | `src/lib/document-pdf.ts:53` | 146 | `dessinerEnTete`, `dessinerLignes`, `dessinerTotaux`, `dessinerPied` |
| `envoyerRappelsEcheance` | `src/lib/taches/envoyer-rappels.ts:49` | 126 | `chercherFacturesARappeler`, `reserverRappel`, `rassemblerPiecesJointes`, `envoyerRappel`, `annulerReservation` |
| `genererPdfRecu` | `src/lib/recu-pdf.ts:69` | 112 | même découpage que le PDF de document |
| `POST` | `src/app/api/clients/[id]/message/redaction/route.ts:32` | 108 | `lireDemandeRedaction`, `rassemblerContexteClient`, appel à `redigerMessage` |
| `analyserFacture` | `src/lib/taches/analyser-facture.ts:58` | 104 | `telechargerPdf`, `extraireDonnees`, `enregistrerAnalyse` |
| `POST` | `src/app/api/factures/[id]/envoi/route.ts:27` | 103 | `chargerFactureAEnvoyer`, `preparerEnvoi`, `envoyer`, `marquerEnvoyee` |
| `traiterReponse` | `src/lib/taches/traiter-reponse.ts:17` | 102 | `classer`, `appliquerAction`, `notifier` |
| `preparerRelances` | `src/lib/tournee-relances.ts:33` | 93 | `chercherFacturesEnRetard`, `estARelancer`, `creerRelance` |
| `calculerIndicateurs` | `src/lib/tableau-de-bord.ts:36` | 83 | `calculerEncaissements`, `calculerAttenteEtRetards`, `calculerVersement` |
| `POST` | `src/app/api/factures/[id]/paiements/route.ts:38` | 79 | `enregistrerPaiement` (règles) séparé de la route (lecture de la requête, réponse) |

Deux signes confirment que ces fonctions font plusieurs choses :

- la route d'envoi de message contient des commentaires numérotés « 1. », « 2. », « 3. », « 4. » : chaque numéro est une fonction qui n'a pas été extraite ;
- le même code du RIB (nom du fichier, extension, téléchargement) est écrit deux fois : `src/app/api/clients/[id]/message/route.ts:125-144` et `src/lib/taches/envoyer-rappels.ts:130-137`. Proposition : une seule fonction `chargerPieceJointeRib(supabase, parametres)`.

Ce découpage rejoint la proposition de `STRATEGIE-TESTS.md` : sortir les règles des routes vers des cas d'usage rend le code à la fois plus court et testable.

### Fichiers trop longs

| Fichier | Lignes | Proposition |
| --- | --- | --- |
| `src/app/factures/[id]/page.tsx` | 501 | découpage en blocs ci-dessus |
| `src/app/tableau-de-bord/page.tsx` | 375 | idem |
| `src/components/EditeurDocument.tsx` | 366 | hook + composant `LigneDocument` |
| `src/components/FormulaireMessage.tsx` | 359 | hook + composant `ChoixPiecesJointes` |
| `src/lib/relances.ts` | 298 | 3 fichiers : niveaux et ton (`relances-niveaux.ts`), vérification du texte (`relances-verification.ts`), composition de l'e-mail (`relances-email.ts`) |
| `src/lib/tableau-de-bord.ts` | 254 | séparer indicateurs du mois et historique annuel |

## 3. Commentaires

### Commentaires : ce qui est respecté

- 548 lignes de commentaires sur 14 916, soit 3,7 %. Les pages et composants en ont presque aucun.
- La plupart expliquent une raison que le code ne peut pas dire. Exemples à garder :
  - `src/lib/taches/envoyer-rappels.ts:108` : « si deux traitements tournent en même temps, un seul envoie le rappel » ;
  - `src/lib/relances.ts:117` : pourquoi les dates relatives sont refusées ;
  - `src/lib/relances.ts:273` : pourquoi le client est appelé par son nom.

### Ce qui ne l'est pas

| Type de commentaire | Exemples | Proposition |
| --- | --- | --- |
| Étapes numérotées dans une fonction | `src/app/api/clients/[id]/message/route.ts:71`, `:106`, `:124`, `:146` | extraire une fonction par étape ; son nom remplace le commentaire |
| Commentaire qui répète le nom | « Lien qui ouvre WhatsApp… » sur `lienWhatsApp` (`src/lib/whatsapp.ts:39`) ; « Nom de fichier sans caractère gênant » sur `nomFichierSur` (`src/lib/message-libre.ts:77`) ; « Niveau de relance dû… » sur `niveauDu` (`src/lib/relances.ts:32`) | supprimer |
| Unité ou format écrit en commentaire | « En francs CFA », « AAAA-MM-JJ » (`src/lib/depenses.ts:27`, `:29`, `src/lib/paiements.ts:10`) | le mettre dans le nom ou le type : `montantFcfa`, `type DateISO = string` |
| En-tête de fichier qui décrit le contenu | « Logique sans dépendance au serveur » (`src/lib/relances.ts:3`, `src/lib/depenses.ts:3`, `src/lib/message-libre.ts:4-5`) | supprimer ; l'information vaut pour tout un dossier, la dire une fois dans le README |
| Long bloc d'explication | `src/lib/tournee-relances.ts:10-16` (7 lignes) | garder 1 ou 2 lignes ; le reste devient des noms de fonctions |
| Fichiers les plus commentés | `src/lib/whatsapp.ts` (24 %), `src/lib/message-libre.ts` (20 %), `src/lib/parametres.ts` (15 %) | y appliquer les règles ci-dessus en premier |

Règle à retenir : un commentaire reste s'il explique **pourquoi** ; il part s'il dit **quoi**.

## 4. Nombre d'arguments

### Fonctions à plus de 3 arguments

| Fonction | Fichier | Arguments | Proposition |
| --- | --- | --- | --- |
| `calculerIndicateurs` | `src/lib/tableau-de-bord.ts:36` | 5 : `factures, paiements, depenses, tauxCotisations, aujourdhui` | 2 arguments : `calculerIndicateurs(activite, reglages)` avec `activite = { factures, paiements, depenses }` et `reglages = { tauxCotisations, aujourdhui }` |
| `historiqueMensuel` | `src/lib/tableau-de-bord.ts:170` | 4 : `paiements, depenses, aujourdhui, nombreDeMois` | `historiqueMensuel(activite, { aujourdhui, nombreDeMois })` |
| `pdfDuDocument` | `src/lib/documents.ts:106` | 5 : `supabase, userId, type, saisie, numero` | `pdfDuDocument(supabase, userId, document)` avec `document = { type, saisie, numero }` |
| `ecrire` | `src/lib/recu-pdf.ts:52` | 5 : `page, texte, x, y, style` | `ecrire(page, texte, { x, y, ...style })` |
| `ecrireADroite` | `src/lib/recu-pdf.ts:62` | 5 : `page, texte, y, style, retrait` | `ecrireADroite(page, texte, { y, retrait, ...style })` |
| `aDroiteDe` | `src/lib/document-pdf.ts:67` | 5 : `texte, x, y, police, taille` | `aDroiteDe(texte, position, style)` avec `position = { x, y }` et `style = { police, taille }` |
| `couperEnLignes` | `src/lib/recu-pdf.ts:28` | 4 : `texte, police, taille, largeur` | `couperEnLignes(texte, { police, taille }, largeur)` |

### Fonctions à 3 arguments (à la limite)

32 fonctions. Deux groupes peuvent être réduits :

| Groupe | Exemples | Proposition |
| --- | --- | --- |
| `supabase` + `userId` répétés | `creerFactureAvecPdf(supabase, userId, saisie)`, `notifierUtilisateur(supabase, userId, message)`, `trouverOuCreerClient(supabase, userId, extraction)` | un seul objet `session = { supabase, userId }`, ou l'objet `deps` proposé dans `STRATEGIE-TESTS.md` |
| `aujourdhui` passé partout | `bilanClient(factures, paiements, aujourdhui)`, `bilanAnnuel(paiements, depenses, aujourdhui)`, `repartitionParPaiement(paiements, tauxCotisations, aujourdhui)` | le regrouper dans l'objet de réglages ci-dessus |

Les autres (`texteObligatoire(valeur, champ, max)`, `estJourDuRappel(echeance, aujourdhui, demain)`) peuvent rester à 3.

## Ordre de correction proposé

| Étape | Action | Effort | Risque |
| --- | --- | --- | --- |
| 1 | Renommer les variables d'une lettre et les fonctions sans verbe (renommage automatique de l'éditeur) | faible | très faible |
| 2 | Supprimer les commentaires qui répètent le nom ; déplacer unités et formats dans les noms | faible | nul |
| 3 | Regrouper les arguments des 7 fonctions à 4 ou 5 arguments | faible | faible (les tests de calcul existent) |
| 4 | Extraire la fonction commune du RIB et `telechargerFichier` | faible | faible |
| 5 | Découper les routes et tâches de plus de 100 lignes | moyen | moyen : à faire avec les tests de `STRATEGIE-TESTS.md` |
| 6 | Découper les pages et formulaires de plus de 200 lignes | élevé | moyen : vérification visuelle nécessaire |

Les étapes 1 à 4 se font sans changer le comportement. Les étapes 5 et 6 demandent des tests avant de toucher au code.
