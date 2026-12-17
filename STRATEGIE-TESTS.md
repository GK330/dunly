# Stratégie de tests de Dunly

Dunly est une application Next.js 16 (App Router) de facturation et de relance : devis, factures, paiements, reçus, relances par e-mail rédigées par une IA, rappels d'échéance. Elle dépend de quatre services extérieurs : Supabase (Postgres, authentification, stockage de fichiers), Gmail (SMTP pour envoyer, IMAP pour lire les réponses) et un modèle d'IA appelé en HTTP.

Ce document analyse l'existant, puis propose ce qu'il faut tester à chaque étage de la pyramide, ce qu'il ne faut pas tester, et la refactorisation nécessaire pour y arriver.

## 1. Résumé des décisions

| Famille | Décision | Raison principale |
|---|---|---|
| Unitaires solitaires | Oui, on garde les 117 existants, peu d'ajouts | Les calculs purs sont déjà couverts à 80–100 % |
| Unitaires sociaux | **Oui, c'est la priorité** | Les règles les plus risquées (argent, envois réels) vivent dans des fichiers testés à 0 % |
| Tests de routes | Oui, un fichier par route | Sans eux, la plupart des 33 routes restent à 0 % |
| Intégration Postgres | Oui, une dizaine | La sécurité repose sur la Row Level Security, qu'aucun test ne vérifie |
| Intégration SMTP et IA | Oui, quelques-uns, sur des faux serveurs | Vérifier le contrat sans envoyer de vrai e-mail ni payer d'appel d'IA |
| Intégration IMAP | Non pour l'instant | Coût de mise en place élevé pour une fonction secondaire |
| End-to-end | Oui, 4 parcours seulement | Prouver les parcours vitaux, sans alourdir la suite |
| Tests de composants React | Non | Les composants sont des formulaires sans règle métier |
| Refactorisation | Oui, ciblée | Sortir les règles des routes pour pouvoir remplacer la base et la messagerie |

## 2. État des lieux

Mesure faite avec `vitest --coverage` (fournisseur v8) sur tout `src/` :

| Zone | Contenu | Couverture des lignes |
|---|---|---|
| Ensemble de `src/` | | **12,8 %** |
| `src/lib` | règles métier et accès aux services | 43,7 % |
| `src/lib/taches` | traitements : relances, rappels, analyse de facture | 0 % |
| `src/app/api` | 33 routes HTTP | 0 % |
| `src/app` (pages) et `src/components` | 18 pages, 28 composants | 0 % |

Les 117 tests (7 fichiers, 5 secondes) sont tous des tests unitaires de fonctions pures. Ils ne touchent ni base, ni réseau, ni fichiers.

### Ce qui est bien couvert

Le code sépare déjà, par convention, les règles pures des accès serveur : `recu.ts` (pur) et `recu-serveur.ts`, `devis.ts` et `devis-serveur.ts`, etc. Les fichiers purs sont entre 80 et 100 % : `relances.ts` (96 %), `tableau-de-bord.ts`, `recu.ts`, `export-comptable.ts`, `classification.ts` (100 %).

### Ce qui ne l'est pas, et pourquoi

Trois sortes de code sont à 0 % :

1. **Les cas d'usage**, c'est-à-dire les routes et `src/lib/taches`. Ce sont eux qui portent les règles les plus importantes, mais elles sont mêlées aux appels Supabase. Exemple, dans [la route des paiements](src/app/api/factures/[id]/paiements/route.ts) : « un paiement ne peut pas dépasser le reste à payer », « la facture passe en payée quand elle est soldée », « tout paiement annule les relances en attente ». Aucune de ces règles n'est testée, et aucune n'est testable sans base de données.
2. **Les adaptateurs** vers l'extérieur : `messagerie.ts` (SMTP, IMAP), `ia.ts` (HTTP), `parametres.ts` et les fichiers `*-serveur.ts` (Supabase), `document-pdf.ts` et `recu-pdf.ts` (génération de PDF).
3. **L'interface** : pages et composants.

### Obstacles techniques relevés

- Les routes créent elles-mêmes leur client Supabase (`creerClientServeur()`) et les tâches importent directement `envoyerEmail` : on ne peut pas les remplacer dans un test. C'est exactement le cas décrit dans le cours (« Mock ou pas ? ») : sans inversion de dépendance, pas de doublure possible.
- La date du jour est lue dans le code (`aujourdhuiParis()` et `new Date()`, 15 occurrences dans les routes et les tâches). Le résultat dépend du jour d'exécution : le test n'est pas déterministe.
- Les fichiers serveur importent `server-only`, qui lève une erreur hors de Next : ils ne se chargent pas dans vitest tels quels.
- Les hôtes `smtp.gmail.com` et `imap.gmail.com` sont écrits en dur dans `messagerie.ts` : impossible de viser un faux serveur. L'adresse de l'IA, elle, est déjà configurable (`AI_BASE_URL`).
- La connexion se fait par lien magique envoyé par e-mail : un test end-to-end doit pouvoir récupérer ce lien.

## 3. Tests unitaires

### Solitaires : conserver, compléter à la marge

Les tests actuels sont de ce style : une fonction, des entrées, une sortie. Ils conviennent aux « algorithmes retors » du projet : choix du niveau de relance, lecture d'un montant saisi, détection des nombres inventés par l'IA, nettoyage du texte généré. On les garde tels quels.

Ajouts proposés, tous en mémoire :

- les branches manquantes de `extraction.ts` (79 %), `lignes.ts` (82 %) et `depenses.ts` (67 %) ;
- `reponses-api.ts` : une erreur de validation donne un 400 avec son message, une erreur de base donne un 500 sans détail technique ;
- `versionTexte` de `messagerie.ts` (conversion du HTML en texte) ;
- les PDF : `pdf-lib` travaille en mémoire, donc générer un reçu puis le relire pour vérifier qu'il s'ouvre et contient le numéro et le montant reste un test rapide.

On ne multiplie pas ce style au-delà. Le cours le dit : il doit rester minoritaire, sinon on finit par tester la structure du code et non son comportement.

### Sociaux : la priorité

C'est ici que se trouve le plus gros gain, en couverture comme en sécurité. Un test social appelle le cas d'usage complet, laisse collaborer toutes les règles réelles, et ne remplace que ce qui sort de l'ordinateur : la base, la messagerie, l'IA, l'horloge.

Cas d'usage à couvrir, par ordre de risque :

| Cas d'usage | Exemples de scénarios |
|---|---|
| Enregistrer un paiement | paiement partiel : la facture reste en attente ; paiement du solde : elle passe en payée ; montant supérieur au reste : refusé ; facture en brouillon : refusé ; relances en attente annulées |
| Supprimer un paiement | une facture payée redevient en attente |
| Envoyer les rappels d'échéance | échéance demain : un e-mail part avec la facture et le RIB ; rappel déjà envoyé : rien ne part ; réglage désactivé : rien ne part ; client sans e-mail : ignoré ; échec de l'envoi : la facture redevient « à rappeler » |
| Préparer et envoyer une relance | bon niveau selon le retard ; pas de relance pour une facture payée ; texte de l'IA contenant un montant ou une date : remplacé par le modèle fixe |
| Traiter une réponse de client | selon la réponse classée par l'IA, les relances sont mises en pause jusqu'à une date ou arrêtées, et celles en attente sont annulées |
| Garde-fou des e-mails (`email.ts`) | hors production sans adresse de redirection : envoi bloqué ; avec redirection : le destinataire est remplacé |
| Convertir un devis en facture | numérotation suivante, lignes reprises, échéance à 30 jours, devis déjà transformé refusé |

Chaque test s'écrit en « étant donné / quand / alors », avec les mots du métier (facture, reste à payer, relance), comme les critères d'acceptation du cours.

Exemple de ce que donnerait un test social, une fois la refactorisation de la section 4 faite :

```ts
describe("Enregistrer un paiement", () => {
  test("Étant donné une facture de 100 000 FCFA déjà réglée de 40 000, quand j'enregistre 60 000, alors elle passe en payée et sa relance en attente est annulée", async () => {
    // Étant donné
    const factures = new DepotFacturesEnMemoire([{ id: "f1", montant_ttc: 100_000, statut: "en_attente", brouillon: false }]);
    const paiements = new DepotPaiementsEnMemoire([{ facture_id: "f1", montant: 40_000 }]);
    const relances = new DepotRelancesEnMemoire([{ facture_id: "f1", statut: "brouillon" }]);
    const horloge = { aujourdhui: () => "2026-12-14" };

    // Quand
    await enregistrerPaiement(
      { factureId: "f1", montant: 60_000, payeLe: "2026-12-14", mode: "virement" },
      { factures, paiements, relances, horloge }
    );

    // Alors
    expect(factures.lire("f1")?.statut).toBe("payee");
    expect(relances.deLaFacture("f1")[0].statut).toBe("annulee");
  });
});
```

Seuls les dépôts et l'horloge sont doublés. Le calcul du reste à payer, les contrôles et le changement de statut s'exécutent réellement.

### Tests de routes : oui, un fichier par route

Les tests sociaux couvrent les règles, mais pas les 33 routes elles-mêmes. Sans test dédié, seules celles traversées par les quatre parcours end-to-end (section 6) seraient exécutées : les dépenses, l'export comptable, les paramètres, les pièces jointes ou le message libre resteraient à 0 %.

Une route Next est une fonction exportée (`POST(request, contexte)`) : on peut l'appeler directement dans vitest avec un objet `Request`, sans démarrer de serveur. Le test reste rapide et en mémoire.

Pour chaque route, on vérifie son contrat HTTP, c'est-à-dire ce qui lui reste une fois les règles sorties :

| Situation | Réponse attendue |
|---|---|
| Pas de session | 401 |
| Identifiant mal formé ou ressource d'un autre utilisateur | 404 |
| Saisie invalide (champ manquant, montant négatif, fichier trop lourd) | 400 avec un message lisible |
| Saisie valide | 200 ou 201, et l'effet attendu dans les dépôts en mémoire |
| Erreur de la base | 500, sans détail technique dans la réponse |

Le contrôle « pas de session → 401 » s'écrit une seule fois, en boucle sur la liste des 33 routes : toute nouvelle route oubliée dans la liste fait échouer le test.

Pour que ce soit possible, les routes obtiennent leur session et leurs dépôts par un seul module (`src/lib/dependances.ts`). C'est le seul module remplacé dans ces tests, par une session factice et les dépôts en mémoire. On ne remplace donc toujours pas le client Supabase appel par appel.

Ces tests ne remplacent pas les end-to-end : ils n'utilisent ni le vrai routeur de Next, ni le `proxy.ts`, ni la vraie base. Ils prouvent que chaque route traduit correctement une requête en appel de cas d'usage, puis le résultat en réponse.

**Pourquoi pas de `vi.mock` sur le client Supabase ?** Il faudrait imiter la chaîne `.from().select().eq().is().in()` appel par appel. Le test décrirait alors la forme des requêtes, pas le comportement : il casserait à chaque réécriture de requête et resterait vert si la requête était fausse. C'est « l'usine à mocks » que le cours demande d'éviter. On remplace donc un dépôt entier par une version en mémoire, et on vérifie les vraies requêtes en intégration (section 4).

## 4. Refactorisation proposée

Objectif : rendre les cas d'usage testables sans rien changer au comportement. Trois changements.

### a. Sortir les règles des routes

Chaque route garde quatre responsabilités : vérifier la session, lire la requête, appeler un cas d'usage, traduire le résultat en réponse HTTP. Les règles partent dans `src/lib/cas-usage/`.

```ts
// src/lib/cas-usage/enregistrer-paiement.ts
export async function enregistrerPaiement(
  saisie: SaisiePaiement,
  deps: { factures: DepotFactures; paiements: DepotPaiements; relances: DepotRelances; horloge: Horloge }
): Promise<ResultatPaiement> { /* les règles, sans Supabase ni HTTP */ }
```

### b. Définir des interfaces pour ce qui sort de l'ordinateur

| Interface | Implémentation réelle | Doublure de test |
|---|---|---|
| `DepotFactures`, `DepotPaiements`, `DepotRelances`, `DepotParametres` | requêtes Supabase (code déplacé des routes) | dépôt en mémoire (une `Map`) |
| `Messagerie` | `envoyerEmail` | boîte d'envoi en mémoire, qu'on inspecte |
| `ModeleIA` | `appelerModele` | réponse fixée par le test |
| `Horloge` | `aujourdhuiParis()`, `new Date()` | date fixée par le test |
| `StockageFichiers` | Supabase Storage | fichiers en mémoire |

On reste dans le style du projet : des fonctions qui reçoivent un objet `deps`, pas de classes ni de conteneur d'injection. `envoyerRappelsEcheance` reçoit déjà le client Supabase et la date en paramètres : la moitié du chemin est faite.

### c. Trois réglages

- Dans la configuration vitest, remplacer `server-only` par un module vide.
- Rendre les hôtes SMTP et IMAP configurables par variable d'environnement (valeur par défaut : Gmail).
- Garder `after()` dans les routes et les pages, pas dans les cas d'usage.
- Créer `src/lib/dependances.ts`, seul endroit où sont fabriqués la session, les dépôts, la messagerie et l'horloge réels. Les routes et les pages passent toutes par lui.

La refactorisation se fait un cas d'usage à la fois, dans l'ordre du tableau de la section 3, avec les tests écrits dans le même changement. Pas de réécriture d'ensemble.

## 5. Tests d'intégration

Ils vérifient une dépendance à la fois, sans passer par les routes. Ils répondent à la question « le branchement est-il fiable ? », pas « la règle est-elle correcte ? ».

### Postgres et Supabase : oui

Outil : la base locale de Supabase (`supabase start`, qui lance Postgres dans Docker), avec les scripts `supabase/0001` à `0007` appliqués. On la préfère à un Postgres nu lancé par Testcontainers, car le schéma utilise `auth.uid()`, les politiques de sécurité et les buckets de fichiers, qui n'existent que dans Supabase.

| Test | Ce qu'il prouve |
|---|---|
| Chaque dépôt enregistre puis relit | les noms de colonnes et les types correspondent au schéma |
| L'utilisateur A ne lit ni ne modifie les factures de B | la Row Level Security, dont dépend toute la sécurité des routes |
| Deux rappels lancés en même temps sur la même facture | un seul obtient la réservation (`update ... where rappel_echeance_envoye_le is null`) |
| Les 7 scripts SQL exécutés deux fois de suite | ils sont bien rejouables, comme leur en-tête le promet |
| Dépôt puis téléchargement d'un RIB dans le stockage | chemin par utilisateur et politiques du bucket |
| Contraintes (`check`, clés étrangères) | un montant négatif ou un statut inconnu est refusé par la base |

Les tables sont vidées avant chaque scénario.

### SMTP : oui, sur un faux serveur

`messagerie.ts` est testé contre un serveur SMTP local (le paquet `smtp-server` ou un conteneur Mailpit). On vérifie le contrat : expéditeur et nom affiché, adresse de réponse, présence de la version texte, pièces jointes, logo intégré. Aucun message ne quitte la machine.

### Modèle d'IA : oui, avec un faux serveur HTTP

Comme dans l'exemple Stripe du cours, avec `nock` ou `msw`. On vérifie que la requête contient le schéma JSON attendu, et que les réponses sont bien interprétées : 429 et 500 marqués « à réessayer », 413 et 400 non, JSON invalide signalé comme erreur de format. On n'appelle pas le vrai modèle : la réponse varie d'un appel à l'autre et chaque appel est facturé.

### IMAP : non pour l'instant

Simuler un serveur IMAP est nettement plus lourd qu'un serveur SMTP, pour une fonction secondaire (lire les réponses des clients). On couvre l'analyse des messages en unitaire, à partir de messages d'exemple enregistrés, et on accepte que la connexion elle-même ne soit vérifiée qu'à la main.

## 6. Tests end-to-end

Oui, mais quatre seulement. Ils sont lents et fragiles ; ils servent à prouver que les maillons fonctionnent ensemble sur les parcours dont dépend l'activité.

Environnement : l'application démarrée (`next build` puis `next start`), la base Supabase locale, Mailpit pour recevoir les e-mails, un petit serveur qui joue le modèle d'IA (via `AI_BASE_URL`). Outil : Playwright, qui pilote un vrai navigateur et peut aussi appeler les routes directement. La connexion se fait en lisant le lien magique dans la boîte e-mail locale de Supabase.

Le cours montre des tests end-to-end qui appellent l'API HTTP directement. Ici, on passe par le navigateur parce que l'utilisateur de Dunly n'appelle jamais l'API : il clique dans des pages rendues côté serveur, qui lisent la base sans passer par les routes. Un test limité à l'API ne verrait pas ces pages. Le principe reste celui du cours : boîte noire, uniquement par les interfaces publiques.

| Parcours | Étant donné / quand / alors |
|---|---|
| 1. Du devis à la facture envoyée | un client existe ; je crée un devis, le convertis en facture et l'envoie ; un e-mail avec le PDF arrive chez le client |
| 2. Encaissement | une facture de 100 000 FCFA ; j'enregistre 40 000 puis 60 000 ; elle passe en payée, deux reçus numérotés existent, la relance en attente est annulée |
| 3. Relance | une facture en retard de 10 jours ; j'ouvre l'application, valide la relance proposée et l'envoie ; l'e-mail arrive, la relance est marquée envoyée |
| 4. Rappel d'échéance | une facture à échéance demain, rappel activé, RIB déposé ; j'ouvre le tableau de bord deux fois ; un seul e-mail part, avec la facture et le RIB |

On y ajoute un contrôle peu coûteux : sans session, une route répond 401 et une page redirige vers la connexion.

Les cas d'erreur (montant trop élevé, facture en brouillon, etc.) ne sont pas rejoués ici : ils sont couverts en unitaire social, où un échec désigne directement la règle fautive.

## 7. Ce qu'on choisit de ne pas tester

- **Les composants React un par un.** Ce sont des formulaires et des affichages. Leurs règles sont dans `src/lib`, et leurs chemins importants sont traversés par les tests end-to-end. Les tester isolément ferait monter le chiffre de couverture avec des tests liés à la structure de l'interface, qui cassent à chaque changement de mise en page.
- **Le code tiers copié dans le projet** : `file-upload.tsx` (960 lignes) et `reactbits/CountUp.tsx` (487 lignes). On les sort du calcul de couverture.
- **Les services réels** (Gmail, modèle d'IA en production). La délivrabilité des e-mails se vérifie à la main.

## 8. Couverture visée

La couverture est un indicateur, pas l'objectif : 100 % de lignes exécutées ne dit pas que les règles sont vérifiées. On fixe des seuils par zone, contrôlés par vitest, pour qu'une baisse fasse échouer la suite.

| Zone | Aujourd'hui | Seuil visé | Par quels tests |
|---|---|---|---|
| Règles pures (`src/lib`, hors accès serveur) | 80–100 % | 90 % | unitaires |
| Cas d'usage (`src/lib/cas-usage`, `taches`) | 0 % | 85 % | unitaires sociaux |
| Adaptateurs (dépôts, messagerie, IA) | 0 % | 70 % | intégration |
| Routes (`src/app/api`) | 0 % | 85 % | tests de routes, puis end-to-end |
| Composants et pages | 0 % | pas de seuil | end-to-end |

Les seuils sont des objectifs proposés, pas des mesures. Une fois les routes amincies, l'essentiel du code qui contient des décisions est dans les quatre premières lignes du tableau.

## 9. Organisation et ordre de mise en place

```
tests/
  unitaires/      rapides, sans infrastructure, lancés à chaque enregistrement
  integration/    base Supabase locale, faux SMTP, faux serveur d'IA
  e2e/            Playwright, application complète
```

Scripts : `test` (unitaires), `test:integration`, `test:e2e`, `test:couverture`. Le projet n'a pas d'intégration continue : on ajoute un workflow GitHub Actions qui lance les unitaires à chaque push, et l'intégration et les end-to-end sur chaque pull request.

Ordre proposé, du gain le plus rapide au plus coûteux :

1. Mesure de couverture avec seuils, module vide pour `server-only`, tests des branches manquantes.
2. Refactorisation et tests sociaux de « enregistrer un paiement » et « envoyer les rappels » : les deux endroits où une erreur coûte de l'argent ou envoie un e-mail à tort.
3. Les autres cas d'usage du tableau de la section 3, avec le test de chaque route au fur et à mesure qu'elle est amincie.
4. Intégration Postgres, en commençant par la Row Level Security.
5. Intégration SMTP et IA.
6. Les quatre parcours end-to-end et le workflow d'intégration continue.
