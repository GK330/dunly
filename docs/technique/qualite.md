# Qualité et tests

## Porte de qualité

Vercel exécute avant chaque mise en ligne :

```text
npm run lint && npm run typecheck && npm run test && npm run build
```

Un échec bloque le déploiement. Les mêmes commandes se lancent en local avant de pousser.

## Tests

Vitest, dans `tests/`. Ils ne touchent ni base, ni réseau :

- **Calculs purs** : montants, numéros, niveaux de relance, classification, ticket du mois, export.
- **Cas d'usage** avec dépôts en mémoire : envoi de relance, paiements, rappels d'échéance.
- **Accès** : équipe, testeurs, code d'invitation.
- **Telegram** : code de liaison signé, secret du webhook, mise en forme.
- **Documentation** (`tests/documentation.test.ts`) : cohérence des ADR, liens internes, variables d'environnement, et valeurs métier de la documentation comparées aux constantes du code.

## Branches

- `main` est protégée : toute modification passe par une demande de fusion.
- Chaque fusion dans `main` déploie l'application (Vercel) et, si `docs/` a changé, la documentation (GitHub Pages).
