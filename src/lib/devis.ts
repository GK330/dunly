import { echapperHtml, formuleAppel, paragraphesHtml, sujetAvecEntreprise } from "@/lib/html";
import type { Ligne } from "@/lib/lignes";

// Devis : logique sans dépendance au serveur.

export const STATUTS_DEVIS = {
  brouillon: { libelle: "À envoyer", classes: "bg-stone-100 text-stone-800" },
  envoye: { libelle: "Envoyé", classes: "bg-amber-100 text-amber-900" },
  accepte: { libelle: "Accepté", classes: "bg-green-100 text-green-800" },
  refuse: { libelle: "Refusé", classes: "bg-red-100 text-red-800" },
} as const;

export type StatutDevis = keyof typeof STATUTS_DEVIS;

export function estStatutDevis(valeur: unknown): valeur is StatutDevis {
  return typeof valeur === "string" && Object.hasOwn(STATUTS_DEVIS, valeur);
}

export type Devis = {
  id: string;
  user_id: string;
  client_id: string;
  numero: string;
  objet: string | null;
  lignes: Ligne[];
  montant: number;
  // AAAA-MM-JJ
  emis_le: string;
  valable_jusqu_au: string;
  statut: StatutDevis;
  envoye_le: string | null;
  facture_id: string | null;
  created_at: string;
};

export const COLONNES_DEVIS =
  "id, user_id, client_id, numero, objet, lignes, montant, emis_le, valable_jusqu_au, statut, envoye_le, facture_id, created_at";

// Un devis en attente de réponse dont la date de validité est passée
export function estExpire(devis: Pick<Devis, "statut" | "valable_jusqu_au">, aujourdhui: string): boolean {
  return (devis.statut === "brouillon" || devis.statut === "envoye") && devis.valable_jusqu_au < aujourdhui;
}

export type DonneesEmailDevis = {
  numero: string;
  objet: string | null;
  montant: string;
  valableJusquAu: string;
  signature: string;
  // Nom du client et nom de l'entreprise : ils personnalisent l'e-mail
  client?: string | null;
  entreprise?: string | null;
};

// E-mail qui accompagne le devis en pièce jointe, rédigé comme une personne l'écrirait
// (un message anonyme réduit à « devis n°, montant » part en indésirable)
export function composerEmailDevis(donnees: DonneesEmailDevis) {
  const objet = donnees.objet?.trim();
  const devis = `notre devis ${donnees.numero}${objet ? ` pour « ${objet} »` : ""}`;

  const corps = [
    `Comme convenu, voici en pièce jointe ${devis} : ${donnees.montant}, valable jusqu'au ${donnees.valableJusquAu}.`,
    "Pour l'accepter, il suffit de répondre à ce message. Dites-nous aussi si vous souhaitez ajuster quelque chose.",
  ];

  const html = [
    `<p>${echapperHtml(formuleAppel(donnees.client))}</p>`,
    ...corps.map((paragraphe) => `<p>${echapperHtml(paragraphe)}</p>`),
    paragraphesHtml(donnees.signature.trim() || "Cordialement"),
  ].join("\n");

  return {
    sujet: sujetAvecEntreprise(
      donnees.entreprise,
      objet ? `${objet} (devis ${donnees.numero})` : `devis ${donnees.numero}`
    ),
    html,
  };
}

// Message WhatsApp qui présente le devis (le PDF est à joindre à la main)
export function messageWhatsAppDevis(donnees: DonneesEmailDevis): string {
  return [
    "Bonjour,",
    "",
    `Voici notre devis n° ${donnees.numero}${donnees.objet ? ` (${donnees.objet})` : ""}, d'un montant de ${donnees.montant}, valable jusqu'au ${donnees.valableJusquAu}.`,
    "",
    "Dites-nous si cela vous convient.",
    "",
    donnees.signature.trim() || "Cordialement",
  ].join("\n");
}
