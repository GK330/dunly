# Dunly

Outil de facturation et de relance des impayés d'une petite entreprise qui facture en francs CFA : devis, factures, paiements et reçus, relances rédigées par une IA sous validation humaine, lecture des réponses des clients, notifications Telegram, et tableau de bord de ce que le dirigeant peut se verser.

## Documentation

Toute la documentation est dans [`docs/`](docs/README.md), et publiée sur **https://gk330.github.io/dunly/** :

- [Mode d'emploi](docs/guide/index.md)
- [Spécification métier](docs/metier/index.md)
- [Architecture technique](docs/technique/index.md) et [configuration](docs/technique/configuration.md)
- [Décisions d'architecture (ADR)](docs/adr/index.md)
- [Maintenir la documentation](docs/contribuer.md)

## Lancer en local

Node.js 22 ou plus.

```powershell
npm install
Copy-Item .env.example .env.local   # puis remplir les valeurs (docs/technique/configuration.md)
npm run dev
```

Vérifications avant de pousser (les mêmes que Vercel) :

```powershell
npm run lint; if ($?) { npm run typecheck }; if ($?) { npm test }
```
