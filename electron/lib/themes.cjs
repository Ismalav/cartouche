// Les thèmes écrits par les joueurs : des feuilles de style rangées dans un dossier, avec leurs images.
const fs = require("fs");
const path = require("path");
const chemins = require("./chemins.cjs");
const { Souci } = require("./util.cjs");

const DOSSIER = path.join(chemins.base, "themes");
/** Livré avec l'appli, et copié chez le joueur seulement s'il le demande. */
const EXEMPLE = path.join(__dirname, "..", "exemples", "nouvel-an.css");
const TAILLE_MAX = 1 << 20;
const TYPES = {
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
};

const estTheme = (nom) => path.extname(nom).toLowerCase() === ".css";

/** Un nom venu de la page ou d'un thème ne doit jamais sortir du dossier. */
function cheminDe(nom) {
  const texte = String(nom);
  if (!texte || texte !== path.basename(texte) || /[:\\/]/.test(texte) || !typeDe(texte))
    throw new Souci("Ce thème n'existe pas.");
  return path.join(DOSSIER, texte);
}

const typeDe = (nom) => TYPES[path.extname(nom).toLowerCase()];

/** « @name » et « @author » en tête du fichier, comme dans les thèmes de BetterDiscord. */
function entete(css, fichier) {
  const debut = /^\s*\/\*([\s\S]*?)\*\//.exec(css)?.[1] ?? "";
  const champ = (nom) => new RegExp(`@${nom}[ \\t]+(.+)`).exec(debut)?.[1].trim().slice(0, 60) ?? "";
  return { nom: champ("name") || path.parse(fichier).name, auteur: champ("author") };
}

function lister() {
  if (!fs.existsSync(DOSSIER)) return [];
  return fs
    .readdirSync(DOSSIER)
    .filter(estTheme)
    .map((fichier) => {
      const chemin = path.join(DOSSIER, fichier);
      const version = Math.round(fs.statSync(chemin).mtimeMs);
      return { fichier, version, ...entete(fs.readFileSync(chemin, "utf8"), fichier) };
    });
}

const lire = (fichier) => fs.readFileSync(cheminDe(fichier), "utf8");

function ecrire(fichier, css) {
  if (!estTheme(fichier)) throw new Souci("Ce thème n'existe pas.");
  if (String(css).length > TAILLE_MAX) throw new Souci("Ce thème est trop gros.");
  fs.mkdirSync(DOSSIER, { recursive: true });
  fs.writeFileSync(cheminDe(fichier), String(css));
}

/** Un nom de fichier libre, d'après celui qu'on voudrait. */
function nomLibre(voulu) {
  const { name } = path.parse(voulu);
  for (let numero = 1; ; numero++) {
    const fichier = `${name}${numero > 1 ? `-${numero}` : ""}.css`;
    if (!fs.existsSync(path.join(DOSSIER, fichier))) return fichier;
  }
}

function creer(css, voulu = "theme.css") {
  const fichier = nomLibre(voulu);
  ecrire(fichier, css);
  return fichier;
}

function importer(chemin) {
  if (!estTheme(chemin) || fs.statSync(chemin).size > TAILLE_MAX)
    throw new Souci("Choisis un fichier .css de moins de 1 Mo.");
  return creer(fs.readFileSync(chemin, "utf8"), path.basename(chemin));
}

const ajouterExemple = () => importer(EXEMPLE);

/**
 * Prévient quand un fichier change, pour voir le résultat pendant qu'on l'écrit dans un autre éditeur. Linux
 * limite le nombre de dossiers surveillés : sans cette surveillance, l'appli marche quand même.
 */
function surveiller(change) {
  const prevenir = (erreur) => console.error("Dossier des thèmes :", erreur.message);
  let attente;
  try {
    fs.mkdirSync(DOSSIER, { recursive: true });
    fs.watch(DOSSIER, () => {
      clearTimeout(attente);
      attente = setTimeout(change, 150);
    }).on("error", prevenir);
  } catch (erreur) {
    prevenir(erreur);
  }
}

module.exports = {
  DOSSIER,
  ajouterExemple,
  cheminDe,
  creer,
  ecrire,
  entete,
  importer,
  lire,
  lister,
  surveiller,
  typeDe,
};
