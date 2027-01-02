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

/** Écrite à chaque lecture de l'équipe, sans rien dire d'utile. */
const SANS_INTERET = /No target process selected/;

/** Les erreurs écrites par Azahar, avec leur nombre et l'heure de la dernière, en secondes de jeu. */
function erreursDe(fichier, combien = 40) {
  const vues = new Map();
  for (const ligne of lireFichier(fichier).split(/\r?\n/)) {
    const [, heure, erreur] = /^\[\s*([\d.]+)\]\s*(.*<(?:Error|Critical)>.*)$/.exec(ligne) ?? [];
    if (!erreur || SANS_INTERET.test(erreur)) continue;
    const fois = (vues.get(erreur)?.fois ?? 0) + 1;
    vues.delete(erreur);
    vues.set(erreur, { fois, heure: Math.round(heure) });
  }
  const lignes = [...vues].map(
    ([erreur, { fois, heure }]) => `${fois} fois, dernière à ${heure} s : ${erreur}`,
  );
  return sansNoms(lignes.slice(-combien).join("\n"));
}

/** Les dernières lignes d'un journal : un émulateur qui plante y laisse souvent la raison. */
const finDe = (fichier, combien = 25) =>
  sansNoms(
    lireFichier(fichier)
      .trimEnd()
      .split(/\r?\n/)
      .filter((ligne) => !SANS_INTERET.test(ligne))
      .slice(-combien)
      .join("\n"),
  );

module.exports = { OUVERT, FERME, arretBrutal, noter, relire, erreursDe, finDe, sansNoms };
