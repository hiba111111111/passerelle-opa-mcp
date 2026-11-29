// Fiche d'avancement n° 1 (modèle de l'annexe du cahier des charges) — node fiche1.js <sortie.docx>
const fs = require("fs");
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, AlignmentType,
  WidthType, ShadingType, BorderStyle, LevelFormat, ExternalHyperlink,
} = require("docx");

const out = process.argv[2];
const GREEN = "00853F", LIGHT = "E8F5EC", FONT = "Arial";
const BODY = 21;
const W = 9638, LABEL = 2700, VALUE = W - LABEL;
const border = { style: BorderStyle.SINGLE, size: 4, color: "BFBFBF" };
const borders = { top: border, bottom: border, left: border, right: border };
const margins = { top: 70, bottom: 70, left: 110, right: 110 };

function runs(text, size = BODY) {
  return text.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map((t) => t.startsWith("**")
    ? new TextRun({ text: t.slice(2, -2), bold: true, size, font: FONT })
    : new TextRun({ text: t, size, font: FONT }));
}
const para = (t) => new Paragraph({ children: runs(t), spacing: { after: 30 } });
const puce = (t) => new Paragraph({ children: runs(t), numbering: { reference: "puces", level: 0 }, spacing: { after: 20 } });

function ligne(label, contenu) {
  return new TableRow({
    children: [
      new TableCell({
        width: { size: LABEL, type: WidthType.DXA }, borders, margins,
        shading: { fill: LIGHT, type: ShadingType.CLEAR, color: "auto" },
        children: [new Paragraph({ children: [new TextRun({ text: label, bold: true, size: BODY, font: FONT })] })],
      }),
      new TableCell({ width: { size: VALUE, type: WidthType.DXA }, borders, margins, children: contenu }),
    ],
  });
}

const lien = "https://github.com/hiba111111111/passerelle-opa-mcp/commit/a8eb840";

const doc = new Document({
  styles: { default: { document: { run: { font: FONT, size: BODY } } } },
  numbering: { config: [{ reference: "puces", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•",
    alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 300, hanging: 200 } } } }] }] },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 900, bottom: 900, left: 1134, right: 1134 } } },
    children: [
      new Paragraph({ alignment: AlignmentType.RIGHT, spacing: { after: 60 },
        children: [new TextRun({ text: "EMSI · Projets encadrés S9 · 2026/2027 · Cahier des charges I2 · Pr. Lalla Amina Charaf", size: 17, font: FONT, color: "666666" })] }),
      new Paragraph({ spacing: { after: 40 },
        children: [new TextRun({ text: "Fiche d'avancement n° 1", bold: true, size: 34, font: FONT, color: GREEN })] }),
      new Paragraph({ spacing: { after: 140 }, border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: GREEN, space: 4 } },
        children: [new TextRun({ text: "Semaine du 24 au 29 novembre 2026 (sans séance) — rattrapage des séances 1 et 2", size: BODY, font: FONT, color: "444444" })] }),
      new Table({
        width: { size: W, type: WidthType.DXA }, columnWidths: [LABEL, VALUE],
        rows: [
          ligne("Équipe / sujet", [
            para("I2 — Passerelle OPA pour les appels d'outils MCP d'un agent administratif : blocages, faux refus et latence ajoutée"),
            para("Équipe : ________________________________________________"),
          ]),
          ligne("Séance n°", [para("3 (fiche déposée la veille de la séance 3, semaine du 30 novembre)")]),
          ligne("Fait cette semaine", [
            puce("**Autoformation** : RBAC/ABAC, point de décision (PDP) et d'application (PEP), protocole MCP, Rego — fiche docs/autoformation.md."),
            puce("**Choix du moteur : OPA** (grille pondérée : 465/500 contre 330/500 pour Cedar) — docs/choix_moteur.md."),
            puce("**Liste des 8 outils MCP et matrice d'autorisations** : 5 rôles, 10 règles (R01–R10), 3 quotas — docs/matrice_autorisations.md."),
            puce("**Note de cadrage** (2 pages) et présentation du projet avec le planning semaine par semaine."),
            puce("**Dépôt Git** et **squelette** : OPA 1.22.4 avec les règles R01–R05 et leurs tests, serveur MCP avec l'outil consulter_dossier, le tout dans Docker Compose."),
          ]),
          ligne("Non fait, et pourquoi", [
            puce("Séances 1 et 2 non validées : le cadrage a été rattrapé cette semaine ; validation du jalon 1 demandée en séance 3."),
            puce("7 des 8 outils, la passerelle et l'agent : prévus en semaine 2, une fois le squelette en place."),
            puce("Ollama non lancé : image et modèle de plusieurs Go, mis en place avec l'agent."),
          ]),
          ligne("Point de blocage", [
            puce("Sous Windows, OPA ne voit pas les modifications des fichiers de politiques montés dans Docker (option --watch sans effet). **Contournement** : docker compose restart opa (≈ 2 s, l'agent n'est pas redémarré). Solution prévue en semaine 3 : serveur de bundles interrogé périodiquement."),
            puce("SDK MCP passé en version 2 (API renommée) : code adapté, plus bloquant."),
          ]),
          ligne("Dernière mesure obtenue", [
            puce("Tests unitaires des politiques (opa test) : **15/15 réussis**, couverture **100 %**."),
            puce("Décisions OPA vérifiées : autorisation (R02), refus (R03), escalade (R05)."),
            puce("Application d'une politique modifiée par redémarrage d'OPA : **≈ 1,9 s**."),
            puce("Serveur MCP isolé : aucun accès à Internet, aucun port publié (vérifié)."),
          ]),
          ligne("Lien vers le code (commit)", [
            new Paragraph({ children: [new ExternalHyperlink({ link: lien,
              children: [new TextRun({ text: lien, style: "Hyperlink", size: BODY, font: FONT, color: "0563C1", underline: {} })] })] }),
          ]),
          ligne("Tâches fixées pour la semaine suivante", [
            puce("Faire valider le cadrage (jalon 1) : note de cadrage, liste des outils, matrice d'autorisations."),
            puce("Agent et outils : les 7 outils MCP restants, données fictives complètes, agent LangGraph relié à Ollama."),
            puce("Passerelle : interception de tools/call, appel à OPA, rôle lu dans le jeton JWT, journal JSONL, refus si OPA ne répond pas."),
            puce("Évaluation : format du jeu de test et 30 premiers appels étiquetés."),
            puce("Objectif de la séance 3 : un appel autorisé et un appel refusé de bout en bout, visibles dans le journal."),
          ]),
        ],
      }),
    ],
  }],
});

Packer.toBuffer(doc).then((b) => { fs.writeFileSync(out, b); console.log("écrit", out); });
