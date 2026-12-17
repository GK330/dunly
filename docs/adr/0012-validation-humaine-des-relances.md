# ADR-0012 : Validation humaine des relances par défaut

- **Statut** : Accepté
- **Date** : 2026-10-23

## Contexte

Une relance mal venue (client qui a déjà payé, litige en cours, client important) coûte plus cher qu'une relance en retard d'un jour.

## Décision

Par défaut, **aucune relance ne part sans validation** de l'utilisateur. La relance est préparée, l'utilisateur est prévenu (e-mail, et Telegram s'il est relié), il la relit et la valide. Le paramètre « Valider chaque relance avant son envoi » peut être désactivé : les relances partent alors seules à leur date.

## Conséquences

- Positives : l'utilisateur garde la main sur la relation client.
- Négatives : une relance non validée ne part pas ; d'où les notifications de la veille et le bouton « Valider » dans Telegram ([ADR-0015](./0015-notifications-telegram.md)).
