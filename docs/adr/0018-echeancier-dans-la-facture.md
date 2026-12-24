# ADR-0018 : Échéancier rangé dans la facture, échéance en cours calculée

- **Statut** : Accepté
- **Date** : 2026-12-24

## Contexte

Certains clients paient une facture en plusieurs fois, à des dates convenues dès le départ. Une facture n'avait qu'une échéance : l'utilisateur devait la remplacer à la main par la date du paiement suivant, et le rappel déjà envoyé pour l'ancienne date empêchait celui de la nouvelle. Le statut « en retard », les relances, le rappel de la veille, le tableau de bord et le point Telegram reposent tous sur la colonne `factures.echeance`.

## Décision

1. L'échéancier est rangé **dans la facture**, colonne `echeancier` (`jsonb`) : une liste ordonnée de 2 à 12 échéances `{ date, montant }` dont la somme est le montant TTC. `null` : facture payée en une fois.
2. La colonne `echeance` garde son sens pour tout le reste de l'application : c'est l'**échéance en cours**, la première qui n'est pas entièrement couverte par les paiements, qui les couvrent dans l'ordre. L'application la recalcule à chaque modification de la facture et à chaque paiement enregistré ou supprimé.
3. Quand l'échéance en cours change, le rappel de la veille est réarmé pour la nouvelle date.
4. Les montants affichés au client (rappel, récapitulatif des relances, e-mail d'envoi, PDF) et le tableau de bord tiennent compte de l'échéancier : seule la part des échéances passées compte en retard.

## Conséquences

- Positives : statut, relances, rappel, tableau de bord et Telegram suivent l'échéance en cours sans changer leur logique.
- Positives : l'échéancier se lit et s'écrit avec la facture, en une requête, sans table ni politique RLS de plus.
- Négatives : la colonne `echeance` est une valeur calculée stockée : tout code qui change les paiements doit la recalculer (cas d'usage des paiements).
- Négatives : la validation de la liste (dates, montants, somme) est faite par l'application ; la base ne vérifie que la forme (tableau de 2 à 12 éléments).
- Négatives : le PDF d'une facture n'est pas refait si l'échéancier change après sa création.

## Alternatives écartées

- Une table `echeances` : une politique RLS et des jointures de plus pour une liste toujours lue et écrite avec sa facture.
- Une facture par échéance : numérotation faussée, et le client reçoit plusieurs factures pour une seule prestation.
- Changer l'échéance à la main après chaque paiement : oublis, et le rappel de la nouvelle date ne partait pas.
