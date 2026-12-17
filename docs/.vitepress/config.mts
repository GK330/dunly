import { defineConfig } from "vitepress";

// Site public de la documentation : construit depuis les mêmes fichiers Markdown que lit l'agent
// (docs/), publié sur GitHub Pages par .github/workflows/documentation.yml.
export default defineConfig({
  lang: "fr-FR",
  title: "Dunly",
  description: "Documentation de Dunly : mode d'emploi, spécification métier, technique et décisions.",
  base: "/dunly/",
  cleanUrls: true,
  lastUpdated: true,
  srcExclude: ["README.md"],
  themeConfig: {
    nav: [
      { text: "Mode d'emploi", link: "/guide/" },
      { text: "Métier", link: "/metier/" },
      { text: "Technique", link: "/technique/" },
      { text: "Décisions", link: "/adr/" },
    ],
    sidebar: {
      "/guide/": [
        {
          text: "Mode d'emploi",
          items: [
            { text: "Démarrer", link: "/guide/" },
            { text: "Factures et devis", link: "/guide/factures-et-devis" },
            { text: "Paiements et tableau de bord", link: "/guide/paiements-et-tableau-de-bord" },
            { text: "Relances et réponses", link: "/guide/relances-et-reponses" },
            { text: "Notifications Telegram", link: "/guide/telegram" },
            { text: "Questions fréquentes", link: "/guide/faq" },
          ],
        },
      ],
      "/metier/": [
        {
          text: "Spécification métier",
          items: [
            { text: "Vue d'ensemble", link: "/metier/" },
            { text: "Factures et devis", link: "/metier/factures-et-devis" },
            { text: "Paiements et tableau de bord", link: "/metier/paiements-et-tableau-de-bord" },
            { text: "Rappels et relances", link: "/metier/relances" },
            { text: "Réponses des clients", link: "/metier/reponses-clients" },
            { text: "Notifications", link: "/metier/notifications" },
            { text: "Accès et comptes", link: "/metier/acces-et-comptes" },
            { text: "Glossaire", link: "/metier/glossaire" },
          ],
        },
      ],
      "/technique/": [
        {
          text: "Technique",
          items: [
            { text: "Architecture", link: "/technique/" },
            { text: "Configuration", link: "/technique/configuration" },
            { text: "Base de données", link: "/technique/base-de-donnees" },
            { text: "Tâches et intégrations", link: "/technique/taches-et-integrations" },
            { text: "Qualité et tests", link: "/technique/qualite" },
            { text: "Maintenir la documentation", link: "/contribuer" },
          ],
        },
      ],
      "/adr/": [
        {
          text: "Décisions (ADR)",
          items: [
            { text: "Index", link: "/adr/" },
            { text: "Modèle et règles", link: "/adr/modele" },
          ],
        },
      ],
    },
    search: { provider: "local" },
    outline: { label: "Sur cette page" },
    docFooter: { prev: "Page précédente", next: "Page suivante" },
    lastUpdated: { text: "Mis à jour le" },
    darkModeSwitchLabel: "Apparence",
    sidebarMenuLabel: "Menu",
    returnToTopLabel: "Haut de page",
    editLink: {
      pattern: "https://github.com/GK330/dunly/edit/main/docs/:path",
      text: "Modifier cette page",
    },
    socialLinks: [{ icon: "github", link: "https://github.com/GK330/dunly" }],
  },
});
