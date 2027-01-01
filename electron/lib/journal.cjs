// Ce que Cartouche fait et ce qui rate, gardé sur ce PC. Rien n'en part : le joueur en fait un rapport
// s'il le veut, et l'envoie lui-même.
const fs = require("fs");
const os = require("os");
const path = require("path");
const chemins = require("./chemins.cjs");
const { horodatage } = require("./util.cjs");

const FICHIER = path.join(chemins.base, "journal.txt");
const PRECEDENT = path.join(chemins.base, "journal-precedent.txt");
const TAILLE_MAX = 200_000;

const enMotif = (texte) => texte.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Retire le nom de la session Windows, celui du PC et les adresses internet. */
function sansNoms(texte, { dossier = os.homedir(), pc = os.hostname() } = {}) {
  const avecBarres = enMotif(dossier).replaceAll("\\\\", "[\\\\/]+");
  const joueur = path.win32.basename(dossier); // découpe aussi les chemins d'un Mac
  let propre = String(texte)
    .replace(new RegExp(avecBarres, "gi"), "~")
    .replace(/\b\d{1,3}(\.\d{1,3}){3}\b/g, (adresse) => (adresse === "127.0.0.1" ? adresse : "[adresse]"));
  for (const [nom, remplace] of [
    [joueur, "[joueur]"],
    [pc, "[pc]"],
  ])
    if (nom.length > 2) propre = propre.replace(new RegExp(`\\b${enMotif(nom)}\\b`, "gi"), remplace);
  return propre;
}

const enTexte = (morceau) =>
  morceau instanceof Error
    ? (morceau.stack ?? morceau.message)
    : typeof morceau === "string"
      ? morceau
      : JSON.stringify(morceau);

/** Écrit tout de suite : après un plantage, il serait trop tard. */
function noter(...morceaux) {
  try {
    fs.mkdirSync(chemins.base, { recursive: true });
    if (fs.statSync(FICHIER, { throwIfNoEntry: false })?.size > TAILLE_MAX) fs.renameSync(FICHIER, PRECEDENT);
    fs.appendFileSync(FICHIER, `${horodatage()} ${sansNoms(morceaux.map(enTexte).join(" "))}\n`);
  } catch {
    // Un disque plein ne doit pas empêcher de jouer.
  }
}

function lireFichier(fichier) {
  try {
    return fs.readFileSync(fichier, "utf8");
  } catch {
    return "";
  }
}

const relire = () => lireFichier(PRECEDENT) + lireFichier(FICHIER);

const OUVERT = "Cartouche ouvert";
const FERME = "Cartouche fermé";

/** Vrai si la dernière fois, Cartouche s'est arrêté sans passer par sa fermeture. */
function arretBrutal() {
  const contenu = relire();
  return contenu.lastIndexOf(OUVERT) > contenu.lastIndexOf(FERME);
}

/** Les dernières erreurs écrites par Azahar, qui tient son propre journal. */
const erreursDe = (fichier, combien = 40) =>
  sansNoms(
    [
      ...new Set(
        lireFichier(fichier)
          .split(/\r?\n/)
          .filter((ligne) => /<(Error|Critical)>/.test(ligne))
          .map((ligne) => ligne.replace(/^\[\s*[\d.]+\]\s*/, "")),
      ),
    ]
      .slice(-combien)
      .join("\n"),
  );

/** Les dernières lignes d'un journal : un émulateur qui plante y laisse souvent la raison. */
const finDe = (fichier, combien = 25) =>
  sansNoms(lireFichier(fichier).trimEnd().split(/\r?\n/).slice(-combien).join("\n"));

module.exports = { OUVERT, FERME, arretBrutal, noter, relire, erreursDe, finDe, sansNoms };
