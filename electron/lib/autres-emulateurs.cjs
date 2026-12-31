// Où les autres émulateurs rangent leurs sauvegardes sur ce PC. Rien n'y est jamais écrit.
const fs = require("fs");
const os = require("os");
const path = require("path");
const rom = require("./rom.cjs");

const EXTENSIONS = [".sav", ".srm", ".dsv", ".sa1"];
const TAILLE_MAX = 2 ** 21;
const GARDEES = 60;

const estSauvegarde = (fichier) =>
  EXTENSIONS.includes(path.extname(fichier).toLowerCase()) || path.basename(fichier).toLowerCase() === "main";

const lister = (dossier) => {
  try {
    return fs.readdirSync(dossier, { withFileTypes: true });
  } catch {
    return [];
  }
};

/** Azahar et ses cousins : un dossier par jeu, au numéro du jeu. */
function de3ds(base) {
  const racine = path.join(base, "sdmc", "Nintendo 3DS", "0".repeat(32), "0".repeat(32), "title", "00040000");
  return rom.TITRES_3DS.map((titre) =>
    path.join(racine, titre.slice(8).toLowerCase(), "data", "00000001", "main"),
  );
}

const fichiersDe = (dossier) =>
  lister(dossier)
    .filter((entree) => entree.isFile() && estSauvegarde(entree.name))
    .map((entree) => path.join(dossier, entree.name));

/** RetroArch range parfois les sauvegardes par émulateur. */
const avecSousDossiers = (dossier) => [
  ...fichiersDe(dossier),
  ...lister(dossier)
    .filter((entree) => entree.isDirectory())
    .flatMap((entree) => fichiersDe(path.join(dossier, entree.name))),
];

/** « jeux » : melonDS et mGBA écrivent à côté de la ROM. */
function chercher(jeux, roaming = process.env.APPDATA ?? path.join(os.homedir(), "AppData", "Roaming")) {
  const chemins = [
    ...["Azahar", "Citra", "Lime3DS", "Mandarine"].flatMap((nom) => de3ds(path.join(roaming, nom))),
    ...[
      path.join(roaming, "RetroArch", "saves"),
      "C:\\RetroArch-Win64\\saves",
      "C:\\RetroArch\\saves",
    ].flatMap(avecSousDossiers),
    ...new Set(jeux.map((jeu) => path.dirname(jeu.chemin))),
  ].flatMap((chemin) => (estSauvegarde(chemin) ? [chemin] : avecSousDossiers(chemin)));
  return [...new Set(chemins)]
    .map((chemin) => ({ chemin, infos: fs.statSync(chemin, { throwIfNoEntry: false }) }))
    .filter(({ infos }) => infos?.isFile() && infos.size <= TAILLE_MAX)
    .map(({ chemin, infos }) => ({ chemin, date: infos.mtimeMs }))
    .sort((a, b) => b.date - a.date)
    .slice(0, GARDEES);
}

module.exports = { EXTENSIONS, TAILLE_MAX, chercher, estSauvegarde };
