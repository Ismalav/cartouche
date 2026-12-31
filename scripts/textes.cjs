// Liste les textes de l'appli qui n'ont pas de traduction anglaise. Utilisé par les tests ; à la main :
// node scripts/textes.cjs
const fs = require("fs");
const path = require("path");
const racine = path.join(__dirname, "..");
const lire = (f) => fs.readFileSync(path.join(racine, f), "utf8").replaceAll("\r\n", "\n");

const fichiers = (dossier, motif) =>
  !fs.existsSync(path.join(racine, dossier))
    ? []
    : fs
        .readdirSync(path.join(racine, dossier), { recursive: true })
        .filter((f) => motif.test(f))
        .map((f) => `${dossier}/${f.replaceAll("\\", "/")}`);

/** Le code tient sur plusieurs lignes : on le remet à la suite pour y chercher les textes. */
const aplatir = (s) => s.replace(/\s*\n\s*/g, " ").replace(/([([]) /g, "$1");

/** Clé d'un gabarit t`…` : chaque ${…} devient {0}, {1}… Les gabarits imbriqués sont relevés à part. */
function gabarits(source) {
  const cles = [];
  const lireUn = (i) => {
    let cle = "";
    let profondeur = 0;
    for (; source[i] !== "`"; i++) {
      if (source[i] === "$" && source[i + 1] === "{") {
        cle += `{${profondeur++}}`;
        let place = 1;
        i += 2;
        for (; place; i++) {
          if (source[i] === "`") i = lireUn(i + 1);
          else if (source[i] === "{") place++;
          else if (source[i] === "}") place--;
        }
        i--;
      } else cle += source[i];
    }
    cles.push(cle);
    return i;
  };
  for (const trouve of source.matchAll(/(?<![\w$.])(?:t|dire)`/g)) {
    const avant = cles.length;
    lireUn(trouve.index + trouve[0].length);
    cles.splice(avant, cles.length - avant - 1);
  }
  return cles;
}

const chaine = (x) => JSON.parse(`"${x}"`);
const relever = (s, r) => [...s.matchAll(r)].map((m) => chaine(m[1]));
const STR = '"((?:[^"\\\\]|\\\\.)*)"';

function textes() {
  const trouves = new Set();
  const voir = (x) => {
    if (x && /[A-Za-zÀ-ÿ]{2}/.test(x) && !/^(Texte|Texte \{0\}|clavier|manette)$/.test(x)) trouves.add(x);
  };
  for (const fichier of [...fichiers("src", /\.tsx?$/), ...fichiers("electron", /\.cjs$/)]) {
    const contenu = aplatir(lire(fichier));
    gabarits(contenu).forEach(voir);
    for (const debut of [
      "\\bt\\(",
      "Souci\\(",
      "dire\\(",
      "direEnJeu\\(",
      "travail\\(",
      "texte: ",
      "NEUF = ",
      "panne = ",
      'emit\\("souci", ',
      "finir\\(moi, ",
      "moi\\.finVoulue \\? null : ",
      "\\|\\| ",
      "=> ",
    ])
      relever(contenu, new RegExp(debut + STR, "g"))
        .filter((x) => !/^(=>|..\|)/.test(debut) || /^[A-Z].* /.test(x))
        .forEach(voir);
  }
  for (const trouve of lire("electron/lib/fvx.cjs").match(
    /const REFUS[\s\S]*?\n};|const CONTRADICTIONS[\s\S]*?\n];/g,
  ))
    relever(trouve, new RegExp(STR, "g"))
      .filter((x) => /[a-zà-ÿ] /.test(x) && !/^(Could|available)/.test(x))
      .forEach(voir);
  const app = lire("src/App.tsx");
  const partie = lire("src/Partie.tsx");
  const tracker = fichiers("src/tracker", /\.tsx$/)
    .map(lire)
    .join("\n");
  for (const trouve of (partie + tracker).match(
    /const (LISTE|TYPES|STATS|PLACES|NOMS_MARQUES|THEMES|CASES)\b[\s\S]*?;\n/g,
  ))
    relever(trouve, new RegExp(STR, "g"))
      .filter((x) => !/^(F\d+|Start|[A-Z]+|tracker\w+|classique|violet|clair)$/.test(x))
      .forEach(voir);
  relever(aplatir(app), /(?:\? "|: ")(Son [^"]+)"/g).forEach(voir);
  relever(
    lire("src/NouvellePartie.tsx").match(/const FOURNIS[\s\S]*?\n\]/)[0],
    new RegExp(`(?:nom|aide): ${STR}`, "g"),
  ).forEach(voir);
  relever(lire("src/pont.ts").match(/const ANCIENS[\s\S]*?;\n/)[0], new RegExp(`: ${STR}`, "g")).forEach(
    voir,
  );
  const catalogue = JSON.parse(lire("electron/lib/catalogue.json"));
  catalogue.conflits.forEach((x) => voir(x.texte));
  for (const groupe of catalogue.categories) {
    voir(groupe.nom);
    voir(groupe.aide);
    for (const option of groupe.options) {
      voir(option.nom);
      voir(option.aide);
      option.choix?.forEach(([, a, aide]) => {
        voir(a);
        voir(aide);
      });
    }
  }
  const touches = require("../electron/lib/touches.cjs");
  touches.GROUPES.forEach((groupe) => {
    voir(groupe.nom);
    groupe.touches.forEach((x) => voir(x[1]));
  });
  touches.DEPLACER.forEach((x) => voir(x[1]));
  Object.values(touches.NOMS_MANETTE)
    .flat()
    .filter((x) => /[a-zà-ÿ]/.test(x))
    .forEach(voir);
  touches.NOMS.forEach((x) => voir(x));
  relever(
    lire("src/NouvellePartie.tsx").match(/const AIDES_IRONMON[\s\S]*?\n}/)[0],
    new RegExp(`: ${STR}`, "g"),
  ).forEach(voir);
  const regles = require("../electron/lib/regles.json");
  ["standard", "ultimate", "kaizo", "survie"].forEach((k) => regles[k].forEach(voir));
  Object.values(regles.jeux).forEach((x) => Object.values(x).flat().forEach(voir));
  relever(lire("electron/lib/favoris.cjs"), new RegExp(`return ${STR}`, "g")).forEach(voir);
  for (const l of Object.values(require("../electron/lib/boss.cjs").BOSS))
    l.forEach((bloc) => {
      voir(bloc.nom);
      voir(bloc.lieu[0]);
    });
  const succes = require("../electron/lib/succes.cjs");
  for (const trophee of [
    ...Object.keys(require("../electron/lib/boss.cjs").BOSS).flatMap((f) => succes.duJeu(f)),
    ...succes.DE_TOUS,
  ])
    [trophee.groupe, trophee.titre, trophee.texte[0]].forEach(voir);
  for (const j of Object.values(require("../electron/lib/rom.cjs").JEUX)) voir(j.nom);
  const D = require("../electron/lib/dossier.cjs");
  [...Object.values(D.CODES).flatMap((x) => Object.values(x)), ...D.TITRES.map((x) => x[1])].forEach(voir);
  require("../electron/lib/credits.json").forEach((x) => voir(x.role));
  ["mort", "run", "changement"].forEach(voir);
  return [...trouves];
}

const manquants = () => {
  const en = JSON.parse(lire("electron/lib/en.json"));
  return textes().filter((x) => !Object.hasOwn(en, x));
};

module.exports = { textes, manquants };

if (require.main === module)
  console.log(
    manquants()
      .map((x) => JSON.stringify(x))
      .join("\n"),
  );
