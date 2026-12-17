# Analyse de l'architecture des fichiers et plan de migration

Ce document répond à deux questions :

1. Le projet range-t-il ses fichiers par type technique ou par fonctionnalité métier ?
2. Si c'est par type technique, comment passer progressivement à un rangement par fonctionnalité ?

Rien n'a été déplacé dans le code : c'est une analyse et un plan.

## Réponse courte

Le projet est rangé **par type technique** au premier niveau, avec un rangement par fonctionnalité seulement à l'intérieur du dossier `app/`, parce que Next.js l'impose pour les adresses des pages.

| Dossier | Contenu | Rangement |
| --- | --- | --- |
| `src/app/` | 18 pages | par fonctionnalité (imposé par Next.js : un dossier = une adresse) |
| `src/app/api/` | 33 routes | par fonctionnalité (même raison) |
| `src/components/` | 26 composants, tous à plat | **technique** |
| `src/lib/` | 53 fichiers de règles, d'accès aux données et d'outils | **technique** |
| `src/lib/taches/` | 7 traitements | **technique** (regroupés parce que ce sont des « tâches ») |
| `tests/` | 7 fichiers de tests | **technique** |

C'est l'équivalent d'un découpage en couches : `app/` joue le rôle des vues et des contrôleurs, `components/` celui des vues, `lib/` celui du modèle et des services.

## Les preuves

### 1. Une fonctionnalité est éparpillée dans 5 dossiers

Exemple : les relances.

| Rôle | Fichiers | Dossier |
| --- | --- | --- |
| Pages | `relances/page.tsx`, `relances/[id]/page.tsx` | `src/app/relances/` |
| Routes | `route.ts`, `envoyer/`, `statut/`, `pieces-jointes/` | `src/app/api/relances/[id]/` |
| Tâche planifiée | `relances-quotidiennes/route.ts` | `src/app/api/jobs/` |
| Composants | `EditeurRelance.tsx`, `PiecesJointesRelance.tsx`, `BadgeRelance.tsx` | `src/components/` |
| Règles | `relances.ts`, `rediger-relance.ts`, `contexte-relance.ts`, `tournee-relances.ts`, `pieces-jointes.ts`, `charger-pieces-jointes.ts` | `src/lib/` |
| Traitements | `envoyer-relance.ts`, `generer-relance.ts` | `src/lib/taches/` |
| Tests | `relances.test.ts` | `tests/` |

Pour modifier les relances, il faut ouvrir 5 dossiers différents. Rien n'indique, dans `src/lib/`, quels fichiers vont ensemble.

### 2. Les dossiers techniques mélangent toutes les fonctionnalités

- `src/lib/` contient côte à côte `depenses.ts`, `recu-pdf.ts`, `ia.ts`, `whatsapp.ts`, `relances.ts` : dépenses, reçus, IA, messagerie et relances dans la même liste de 42 fichiers.
- `src/components/` contient à plat des composants métier (`FormulaireDepense`, `PaiementsFacture`) et des composants génériques (`BoutonAction`, `DialogueConfirmation`).

### 3. Les noms de fichiers compensent l'absence de dossiers

Les fichiers portent leur fonctionnalité dans leur nom : `recu.ts`, `recu-pdf.ts`, `recu-serveur.ts` ; `devis.ts`, `devis-serveur.ts` ; `FormulaireFacture`, `FormulaireDepense`, `FormulaireClient`. C'est le signe qu'un dossier par fonctionnalité manque.

### 4. Aucune frontière entre fonctionnalités

N'importe quel fichier peut importer n'importe quel autre avec `@/lib/...`. Rien n'empêche, par exemple, les dépenses d'utiliser un détail interne des relances.

## Ce que dit Next.js

Vérifié dans la documentation de la version installée (`node_modules/next/dist/docs/01-app/01-getting-started/02-project-structure.md`) :

- Next.js ne donne pas d'avis sur l'organisation des fichiers (« unopinionated »).
- Seuls les fichiers `page.tsx` et `route.ts` de `app/` créent des adresses. Le dossier `app/` doit donc rester.
- Les autres fichiers peuvent vivre hors de `app/`. La documentation décrit explicitement un découpage « par fonctionnalité ou par route ».

Conséquence : la migration est permise par l'outil. Seules les pages et les routes doivent rester dans `app/`, et elles peuvent devenir très courtes.

## Architecture cible

```text
src/
  app/                      pages et routes : très courtes, elles appellent les fonctionnalités
  fonctionnalites/
    factures/
    documents/              création de devis et de factures (lignes, numéros, PDF)
    devis/
    paiements/              paiements et reçus
    relances/
    reponses/               réponses des clients
    clients/                fiche client et message libre
    depenses/
    tableau-de-bord/        indicateurs et export comptable
    parametres/
    connexion/
  partage/
    supabase/               clients de base de données
    messagerie/             envoi et réception d'e-mails, habillage, WhatsApp
    ia/                     appel au modèle, réessais
    validation/             lecture et contrôle des saisies, réponses d'erreur
    interface/              composants génériques
```

Une fonctionnalité a toujours la même forme :

```text
fonctionnalites/relances/
  index.ts                  la seule porte d'entrée : ce que les autres ont le droit d'utiliser
  regles/                   calculs et vérifications, sans base ni réseau
  cas-usage/                préparer, rédiger, envoyer
  composants/               EditeurRelance, PiecesJointesRelance, BadgeRelance
  tests/                    les tests de la fonctionnalité
```

Trois règles :

1. Une fonctionnalité n'importe une autre fonctionnalité que par son `index.ts`.
2. `partage/` n'importe jamais une fonctionnalité.
3. `app/` ne contient plus de règle métier : une page ou une route lit la demande, appelle la fonctionnalité et répond.

Le dossier `cas-usage/` est celui proposé dans `STRATEGIE-TESTS.md` : les deux chantiers se font ensemble.

## Où va chaque fichier

Répartition établie à partir des noms de fichiers et des fonctions qu'ils exportent. À confirmer fichier par fichier au moment du déplacement.

| Fonctionnalité | Depuis `src/lib/` | Depuis `src/components/` |
| --- | --- | --- |
| `factures` | `facture.ts`, `saisie-facture.ts`, `envoi-facture.ts`, `extraction.ts`, `extraire-facture.ts`, `pdf.ts`, `rappel-echeance.ts`, `taches/analyser-facture.ts`, `taches/envoyer-rappels.ts` | `FormulaireFacture`, `ImportFacturePdf`, `BadgeStatut`, `BadgeAnalyse`, `LectureIA` |
| `documents` | `documents.ts`, `document-pdf.ts`, `lignes.ts` | `EditeurDocument` |
| `devis` | `devis.ts`, `devis-serveur.ts` | — |
| `paiements` | `paiements.ts`, `recu.ts`, `recu-pdf.ts`, `recu-serveur.ts` | `PaiementsFacture` |
| `relances` | `relances.ts`, `rediger-relance.ts`, `contexte-relance.ts`, `tournee-relances.ts`, `pieces-jointes.ts`, `charger-pieces-jointes.ts`, `taches/envoyer-relance.ts`, `taches/generer-relance.ts` | `EditeurRelance`, `PiecesJointesRelance`, `BadgeRelance` |
| `reponses` | `classification.ts`, `classer-reponse.ts`, `taches/relever-reponses.ts`, `taches/traiter-reponse.ts` | `CorrectionCategorie` |
| `clients` | `fiche-client.ts`, `message-libre.ts`, `rediger-message.ts` | `FormulaireClient`, `FormulaireMessage` |
| `depenses` | `depenses.ts` | `FormulaireDepense` |
| `tableau-de-bord` | `tableau-de-bord.ts`, `export-comptable.ts` | `GraphiquesTableauDeBord`, `MontantAnime` |
| `parametres` | `parametres.ts` | `FormulaireParametres`, `RibParametres` |
| `connexion` | — | `FormulaireConnexion`, `BoutonDeconnexion` |
| `partage` | `supabase/*`, `messagerie.ts`, `email.ts`, `habillage-email.ts`, `logo-email.ts`, `html.ts`, `whatsapp.ts`, `ia.ts`, `taches/reessais.ts`, `validation.ts`, `reponses-api.ts`, `notifications.ts`, `utils.ts` | `BoutonAction`, `DialogueConfirmation`, `EnTete`, `NavPrincipale`, `Notifications`, `Montant`, `Mouvement`, `ActualisationTempsReel`, `kokonutui/`, `reactbits/` |

Tests : `relances.test.ts` va dans `relances/tests/`, `recu.test.ts` dans `paiements/tests/`, `documents.test.ts` dans `documents/tests/`, `classification.test.ts` dans `reponses/tests/`, `message-libre.test.ts` dans `clients/tests/`, `rappel-echeance.test.ts` dans `factures/tests/`. `calculs.test.ts` couvre plusieurs fonctionnalités : il est à découper.

## Plan de migration progressive

Principe : une fonctionnalité à la fois, sans changer le comportement. L'application reste utilisable après chaque étape.

### Étape 0 — Préparer le terrain

1. Créer `src/fonctionnalites/` et `src/partage/` (vides).
2. Dans `vitest.config`, élargir la recherche des tests : `tests/**/*.test.ts` **et** `src/**/*.test.ts`. Les anciens et les nouveaux tests tournent ensemble.
3. Noter l'état de départ : `npx tsc --noEmit`, `npx eslint`, `npx vitest run` (120 tests) doivent passer.

### Étape 1 — Déplacer le code partagé

Déplacer vers `src/partage/` les fichiers de la ligne `partage` du tableau. C'est la première étape parce que toutes les fonctionnalités en dépendent : une fois ces fichiers à leur place, leurs chemins ne bougeront plus.

### Étape 2 — Migrer une fonctionnalité pilote : `depenses`

C'est la plus petite (1 fichier de règles, 1 composant, 2 routes, 1 page) et elle dépend peu des autres. Elle sert à valider la méthode.

La méthode, identique pour chaque fonctionnalité :

1. Créer le dossier `src/fonctionnalites/<nom>/`.
2. Déplacer les fichiers avec `git mv` (l'historique est conservé).
3. Créer `index.ts` qui réexporte ce que les autres utilisent.
4. Corriger les imports (le renommage de l'éditeur le fait automatiquement).
5. Déplacer les tests de la fonctionnalité dans son dossier `tests/`.
6. Vérifier : `tsc`, `eslint`, `vitest`, puis ouvrir les pages concernées.
7. Un commit par fonctionnalité : en cas de problème, on revient en arrière d'un seul pas.

### Étape 3 — Migrer les fonctionnalités indépendantes

Dans cet ordre : `parametres`, `connexion`, `clients`, `tableau-de-bord`.

### Étape 4 — Migrer le cœur : documents, factures, devis, paiements

Dans cet ordre, parce que chacune dépend de la précédente : `documents`, `factures`, `paiements`, `devis`.

C'est l'étape la plus risquée : ces fonctionnalités se servent les unes des autres (un devis devient une facture, un paiement appartient à une facture). Chaque lien passe par l'`index.ts` de la fonctionnalité utilisée.

### Étape 5 — Migrer relances et réponses

`relances`, puis `reponses`. Elles dépendent des factures et des paiements, donc elles passent après. Le dossier `src/lib/taches/` disparaît à cette étape : chaque traitement a rejoint sa fonctionnalité.

### Étape 6 — Alléger `app/`

Pour chaque route et chaque page, sortir la règle métier vers `cas-usage/` de sa fonctionnalité. La route ne garde que : lire la demande, appeler le cas d'usage, répondre. Cette étape est commune avec `STRATEGIE-TESTS.md` et `ANALYSE-CLEAN-CODE.md` (découpage des fonctions longues).

### Étape 7 — Verrouiller les frontières

1. Supprimer `src/lib/`, `src/components/` et `tests/`, devenus vides.
2. Ajouter une règle ESLint (`no-restricted-imports`) qui interdit d'importer l'intérieur d'une fonctionnalité depuis une autre : seul `@/fonctionnalites/<nom>` est autorisé, pas `@/fonctionnalites/<nom>/regles/...`.
3. Ajouter la même interdiction de `partage/` vers `fonctionnalites/`.

### Récapitulatif

| Étape | Contenu | Effort | Risque |
| --- | --- | --- | --- |
| 0 | Dossiers et configuration des tests | faible | nul |
| 1 | Code partagé | faible | faible |
| 2 | Pilote : dépenses | faible | faible |
| 3 | Paramètres, connexion, clients, tableau de bord | moyen | faible |
| 4 | Documents, factures, paiements, devis | élevé | moyen |
| 5 | Relances, réponses | moyen | moyen |
| 6 | Alléger pages et routes | élevé | moyen |
| 7 | Règles ESLint de frontière | faible | nul |

Les étapes 0 à 5 ne font que déplacer des fichiers : le comportement ne change pas. L'étape 6 modifie le code et doit être faite avec des tests.

## Ce qu'on y gagne, ce que ça coûte

| Gain | Explication |
| --- | --- |
| Tout au même endroit | modifier les relances = ouvrir un seul dossier |
| Frontières vérifiables | une fonctionnalité ne peut plus utiliser les détails d'une autre |
| Tests à côté du code | on voit tout de suite quelle fonctionnalité n'a pas de tests |
| Suppression simple | retirer une fonctionnalité = supprimer son dossier et ses pages |

| Coût | Explication |
| --- | --- |
| Presque tous les imports changent | travail mécanique, fait par l'éditeur, vérifié par `tsc` |
| Choix parfois discutables | exemple : le rappel d'échéance, placé dans `factures`, pourrait aller dans `relances` |
| `app/` reste séparé | les pages et routes ne peuvent pas quitter `app/` : une fonctionnalité garde donc deux emplacements, mais `app/` ne contient plus que du branchement |

## Limites de cette analyse

- La répartition des fichiers par fonctionnalité vient de leurs noms et de leurs exports, pas d'une lecture complète de chaque fichier.
- Les dépendances entre fonctionnalités (qui importe qui) n'ont pas été mesurées par un outil : l'ordre des étapes 4 et 5 repose sur la logique métier (devis → facture → paiement → relance).
