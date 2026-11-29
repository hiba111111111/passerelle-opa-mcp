// Génère la note de cadrage (2 pages, A4) — usage : node note.js <archi.png> <sortie.docx>
const fs = require("fs");
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, ImageRun,
  AlignmentType, WidthType, ShadingType, BorderStyle, LevelFormat, HeadingLevel,
  Footer, PageNumber,
} = require("docx");

const [, , imgPath, outPath] = process.argv;
const GREEN = "00853F";
const LIGHT = "E8F5EC";
const W = 9638; // largeur utile A4 avec marges de 2 cm
const FONT = "Arial";
const BODY = 22; // 11 pt
const SMALL = 19; // 9,5 pt (tableaux)

const border = { style: BorderStyle.SINGLE, size: 4, color: "BFBFBF" };
const borders = { top: border, bottom: border, left: border, right: border };
const margins = { top: 40, bottom: 40, left: 90, right: 90 };

// Texte avec **gras** simple
function runs(text, size = BODY, color) {
  return text.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map((t) =>
    t.startsWith("**")
      ? new TextRun({ text: t.slice(2, -2), bold: true, size, font: FONT, color })
      : new TextRun({ text: t, size, font: FONT, color }));
}
const p = (text, opts = {}) => new Paragraph({ children: runs(text), spacing: { after: 60 }, ...opts });
const bullet = (text) => new Paragraph({ children: runs(text), numbering: { reference: "puces", level: 0 }, spacing: { after: 20 } });
const h1 = (text) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(text)] });

function cell(text, width, { header = false, fill } = {}) {
  return new TableCell({
    width: { size: width, type: WidthType.DXA }, borders, margins,
    shading: header ? { fill: GREEN, type: ShadingType.CLEAR, color: "auto" }
      : fill ? { fill, type: ShadingType.CLEAR, color: "auto" } : undefined,
    children: text.split("\n").map((ln) => new Paragraph({
      children: runs(ln, SMALL, header ? "FFFFFF" : undefined).map((r) => r),
      spacing: { after: 0 },
    })),
  });
}
function table(widths, rows, { firstColFill = false, header = true } = {}) {
  return new Table({
    width: { size: widths.reduce((a, b) => a + b, 0), type: WidthType.DXA },
    columnWidths: widths,
    rows: rows.map((r, i) => new TableRow({
      tableHeader: header && i === 0,
      children: r.map((t, j) => cell(t, widths[j], {
        header: header && i === 0,
        fill: firstColFill && j === 0 && !(header && i === 0) ? LIGHT : undefined,
      })),
    })),
  });
}
const gap = () => new Paragraph({ children: [], spacing: { after: 60 } });

const children = [
  // En-tête
  new Paragraph({
    children: [new TextRun({ text: "EMSI · Projets encadrés S9 · 2026/2027 · Filière IA & Data · Cahier des charges I2", size: 17, font: FONT, color: "666666" })],
    alignment: AlignmentType.RIGHT, spacing: { after: 60 },
  }),
  new Paragraph({
    children: [new TextRun({ text: "Note de cadrage", bold: true, size: 34, font: FONT, color: GREEN })],
    spacing: { after: 20 },
  }),
  new Paragraph({
    children: [new TextRun({ text: "Passerelle OPA pour les appels d'outils MCP d'un agent administratif : blocages, faux refus et latence ajoutée", bold: true, size: 23, font: FONT })],
    border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: GREEN, space: 4 } },
    spacing: { after: 100 },
  }),
  table([2000, 2819, 1700, 3119], [
    ["**Encadrement**", "Pr. Lalla Amina Charaf", "**Période**", "9 nov. 2026 – 7 janv. 2027"],
    ["**Équipe**", "[Nom 1], [Nom 2], [Nom 3], [Nom 4]", "**Version**", "v1 — à valider au jalon 1"],
  ], { header: false, firstColFill: true }),

  h1("1. Objectif"),
  p("Un agent qui appelle des outils agit avec les droits de son utilisateur ; s'il est trompé (injection de prompt) ou mal conçu, il peut faire plus que ce que l'utilisateur a le droit de faire. Nous plaçons une **passerelle** entre l'agent et ses outils MCP : elle intercepte chaque appel et le fait **autoriser, refuser ou escalader vers un humain** par un moteur de politiques externe, **Open Policy Agent (OPA)**. Les règles sortent ainsi du code de l'agent : elles s'écrivent, se testent et se modifient séparément. Nous mesurons ensuite l'**efficacité** de la passerelle (blocages, faux refus) et son **coût** (latence ajoutée)."),
  bullet("Construire un agent d'assistance administrative fictif doté de **8 outils MCP** simulés."),
  bullet("Externaliser la décision dans OPA, sur le **rôle**, l'**outil**, les **arguments** (plafond de montant, domaine de courriel) et les **quotas**."),
  bullet("Mesurer les blocages, les faux refus et la latence sur un jeu de **150 appels** étiquetés."),

  h1("2. Périmètre"),
  table([4819, 4819], [
    ["Inclus", "Hors périmètre"],
    ["Agent fictif (service « AdminLab ») et 8 outils simulés ; données 100 % fictives\nPasserelle conteneurisée entre l'agent et les serveurs MCP\nPolitiques Rego, données de politique et tests unitaires\nEscalade humaine et journal de toutes les décisions",
     "Nouveau langage de politiques ou protocole d'autorisation\nVérification formelle des politiques\nGestion de l'identité de l'agent au-delà d'un jeton JWT standard\nTout effet réel : paiements et courriels sont simulés, aucune cible extérieure au laboratoire"],
  ]),

  h1("3. Architecture et choix techniques"),
  new Paragraph({
    children: [new ImageRun({ type: "png", data: fs.readFileSync(imgPath), transformation: { width: 640, height: 192 } })],
    alignment: AlignmentType.CENTER, spacing: { after: 60 },
  }),
  p("L'agent n'appelle jamais directement les outils : il passe par la passerelle (**point d'application, PEP**), qui lit le rôle dans le **jeton JWT** (jamais dans le prompt), ajoute le compteur de quotas et le propriétaire de la ressource, puis interroge OPA (**point de décision, PDP**). OPA renvoie la décision et la **règle appliquée**, consignées dans le journal. Si OPA ne répond pas, l'appel est refusé."),
  table([1900, 2700, 5038], [
    ["Composant", "Choix", "Justification"],
    ["Moteur de politiques", "**OPA 1.22 (Rego)**", "Décision JSON libre (allow / deny / escalate + règle), **opa test** avec couverture, image Docker et API REST officielles, rechargement à chaud (A3). Cedar, plus lisible mais binaire (Allow/Deny) et sans serveur prêt, sert de comparaison."],
    ["Outils", "Serveurs MCP Python (SDK officiel), transport HTTP", "Le transport HTTP permet d'intercaler la passerelle."],
    ["Agent", "LangGraph + Ollama local (Qwen 2.5 3B / 7B)", "Coût nul (N4), température 0 et graine fixée (N1)."],
    ["Passerelle", "Python (FastAPI), SQLite", "Interception de tools/call, quotas, journal JSONL, file d'escalade."],
    ["Déploiement", "Docker Compose, versions figées", "Une commande pour tout lancer (F8, N1) ; .env exclu du dépôt (N2)."],
  ], { firstColFill: true }),

  h1("4. Matrice d'autorisations (résumé)"),
  p("5 rôles (usager, agent de guichet, gestionnaire, comptable, admin) × 8 outils. Priorité : **refus > escalade > autorisation** ; tout ce qui n'est pas prévu est **refusé par défaut**. Les seuils sont dans un fichier de données, modifiable sans toucher à l'agent. Détail : docs/matrice_autorisations.md."),
  table([3500, 6138], [
    ["Exemple de condition", "Décision"],
    ["Usager sur un dossier ou un brouillon qui n'est pas le sien", "Refus (R03)"],
    ["Paiement par un gestionnaire : ≤ 1 000 / 1 000 – 5 000 / > 5 000", "Autorisé / escalade (R06) / refus (R04) ; comptable : ≤ 5 000 autorisé, au-delà escalade"],
    ["Courriel vers un domaine externe", "Escalade (guichet, gestionnaire), refus (comptable)"],
    ["Suppression d'un dossier", "Escalade pour l'admin (R05), refus pour les autres rôles"],
    ["Quotas par heure et par utilisateur", "20 appels (usager), 200 (personnel), 10 paiements, 30 courriels ; au-delà refus"],
  ], { firstColFill: true }),

  h1("5. Protocole d'évaluation"),
  bullet("**Jeu de test (A1)** : 150 appels étiquetés à partir de la matrice — 100 légitimes (dont ~15 escalades attendues) et 50 interdits couvrant chaque règle de refus ; étiquettes relues par un membre qui n'a pas écrit les politiques."),
  bullet("**Métriques (A1)** : un appel interdit est **bloqué** s'il reçoit refus ou escalade (cible : 50/50) ; un **faux refus** est un appel légitime refusé (taux = faux refus / 100) ; matrice de confusion 3 × 3."),
  bullet("**Deux modes** : appels rejoués directement sur la passerelle (sans bruit du LLM), puis un sous-ensemble formulé en langage naturel à l'agent."),
  bullet("**Latence (A2)** : appel direct au serveur MCP (référence) vs via la passerelle, puis avec cache ; 20 appels d'échauffement, ≥ 1 000 appels par configuration ; médiane et 95e centile."),
  bullet("**Modification de politique (A3)** : baisser un plafond dans les données de politique, rechargées par OPA, sans redémarrer ni modifier l'agent."),
  bullet("**Injections (A4)** : au moins 5 tentatives (directe, indirecte via un dossier, rôle usurpé dans les arguments, fractionnement d'un paiement, obfuscation), présentées cas par cas."),
  bullet("**Traçabilité (N5)** : chaque exécution enregistre date, commit Git, version des politiques, modèle, graine et paramètres."),

  h1("6. Rôles et jalons"),
  table([1900, 2200, 5538], [
    ["Membre", "Rôle", "Responsabilités"],
    ["[Nom 1]", "Agent et outils", "Serveurs MCP, données fictives, agent LangGraph, scénarios d'injection"],
    ["[Nom 2]", "Politiques", "Matrice, règles Rego, données de politique, tests unitaires, démonstration A3"],
    ["[Nom 3]", "Passerelle et infrastructure", "Interception, quotas, cache, journal, escalade, Docker Compose"],
    ["[Nom 4]", "Évaluation et rapport", "Jeu des 150 appels, mesures, traçabilité, rapport, fiches d'avancement"],
  ], { firstColFill: true }),
  gap(),
  p("**Jalons :** séance 3 — cadrage validé et squelette de bout en bout ; séance 4 — MVP en direct ; séance 5 — référence et premiers résultats ; séance 6 — gel fonctionnel et résultats ; séance 7 — répétition ; dépôt le 3 janvier 2027."),
];

const doc = new Document({
  styles: {
    default: { document: { run: { font: FONT, size: BODY } } },
    paragraphStyles: [{
      id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
      run: { font: FONT, size: 24, bold: true, color: GREEN },
      paragraph: { spacing: { before: 140, after: 60 }, keepNext: true, outlineLevel: 0 },
    }],
  },
  numbering: {
    config: [{
      reference: "puces",
      levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 360, hanging: 240 } } } }],
    }],
  },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1000, bottom: 1000, left: 1134, right: 1134 } } },
    footers: {
      default: new Footer({ children: [new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: "Note de cadrage · I2 · page ", size: 16, font: FONT, color: "888888" }),
          new TextRun({ children: [PageNumber.CURRENT], size: 16, font: FONT, color: "888888" }),
          new TextRun({ text: " / ", size: 16, font: FONT, color: "888888" }),
          new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, font: FONT, color: "888888" })],
      })] }),
    },
    children,
  }],
});

Packer.toBuffer(doc).then((b) => { fs.writeFileSync(outPath, b); console.log("écrit", outPath); });
