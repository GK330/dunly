# Base de données

## Scripts

À exécuter dans l'ordre dans le SQL Editor de Supabase :

| Script | Contenu |
| --- | --- |
| `0001_socle.sql` | Clients, factures, relances ; RLS sur toutes les tables. |
| `0002_fonctionnalites.sql` | Statuts des relances, contenu rédigé, paramètres, réponses des clients. |
| `0003_usage_perso.sql` | Facultatif : retire les colonnes du paiement par carte. |
| `0004_gmail_recus.sql` | Réponses relevées dans Gmail, paiements, reçus, pièces jointes. |
| `0005_depenses.sql` | Dépenses et versements personnels. |
| `0006_factures_devis_whatsapp.sql` | Factures créées dans l'application, devis, téléphone des clients. |
| `0007_rappel_echeance_rib.sql` | Rappel la veille de l'échéance, RIB de l'entreprise. |
| `0008_echeancier.sql` | Échéancier d'une facture payée en plusieurs fois. |

Un changement de schéma = un nouveau script numéroté, jamais la modification d'un script déjà exécuté.

## Tables principales

| Table | Rôle |
| --- | --- |
| `clients` | Nom, e-mail, téléphone. |
| `factures` | Numéro, montant, émission, échéance en cours, échéancier (`jsonb`, facultatif), statut, brouillon, pause ou arrêt des relances. |
| `devis` | Lignes, validité, statut, facture issue du devis. |
| `paiements` | Paiements d'une facture (plusieurs possibles), numéro de reçu. |
| `relances` | Niveau, statut, date prévue, texte, origine du texte (IA, modèle, utilisateur). |
| `reponses_clients` | Réponse relevée, catégorie, date promise, action appliquée. Identifiant du message unique. |
| `depenses` | Dépenses et versements personnels. |
| `parametres` | Nom affiché, signature, coordonnées, taux de cotisations, validation des relances, rappel de la veille, RIB. |
| `pieces_jointes` | Documents joints aux relances. |

## Sécurité

- RLS activée partout : chaque ligne porte un `user_id`, et les politiques limitent lecture et écriture à `auth.uid()`.
- Fichiers dans le compartiment privé `pieces-jointes`, rangés par `<user_id>/…`.
- Données hors schéma : la liaison Telegram est dans `app_metadata.telegram` du compte (modifiable par le serveur seulement).
