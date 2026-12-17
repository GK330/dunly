# Accès et comptes

Voir [ADR-0014](../adr/0014-acces-equipe-testeurs-invitation.md).

| Type de compte | Qui | Données | Envoi d'e-mails et relève Gmail |
| --- | --- | --- | --- |
| Équipe | Adresses de `EMAILS_AUTORISES` | Les siennes | Oui, depuis la boîte de l'entreprise |
| Compte de test | Tout autre compte, dès qu'une équipe est définie | Les siennes, vides au départ | Non |

Règles :

1. On crée un compte avec le **code d'invitation**, sans vérification de l'adresse e-mail.
2. Chaque compte ne voit que ses propres données (Row Level Security, [ADR-0003](../adr/0003-supabase.md)).
3. Un compte connecté mais non autorisé ne reçoit aucune page ni aucune donnée.
4. À l'inscription, l'entreprise saisit son nom, ses coordonnées et son logo : ils apparaissent sur les PDF et les e-mails.
