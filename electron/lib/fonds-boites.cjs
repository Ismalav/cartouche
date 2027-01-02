// Les fonds des boîtes de chaque jeu, tirés de la ROM du joueur, une seule fois et sur son PC. Rien n'est
// livré avec l'appli. Un jeu dont les fonds ne sont pas trouvés reste sans : ce n'est pas une panne.
const fs = require("fs");
const path = require("path");
const chemins = require("./chemins.cjs");
const { lz77, narc, ouvrirDs } = require("./logo.cjs");
const { image } = require("./modele/textures.cjs");
const { png } = require("./rendu.cjs");
const { Rom } = require("./romfs.cjs");
const rom = require("./rom.cjs");
const { ecrire, lireSansSouci } = require("./util.cjs");

const dossier = path.join(chemins.base, "visuels", "fonds");
const VERSION = 1;

/* ---- Dessins en carreaux de 8 × 8, sur GBA et DS ---- */

const composante = (couleur, rang) => Math.round((((couleur >> (rang * 5)) & 31) * 255) / 31);

/** « zone » : l'intérieur du cadre, sans le bandeau du nom. « point » rend un numéro de couleur. */
function assembler({ colonnes, plan, point, couleurs, zone }) {
  const pixels = Buffer.alloc(zone.l * zone.h * 4, 255);
  for (let y = 0; y < zone.h; y++)
    for (let x = 0; x < zone.l; x++) {
      const [px, py] = [x + zone.x, y + zone.y];
      const entree = plan.readUInt16LE(((py >> 3) * colonnes + (px >> 3)) * 2);
      const dansX = entree & 0x400 ? 7 - (px & 7) : px & 7;
      const dansY = entree & 0x800 ? 7 - (py & 7) : py & 7;
      const place = point(entree & 0x3ff, dansX, dansY, entree >> 12) * 2;
      const couleur = place + 2 <= couleurs.length ? couleurs.readUInt16LE(place) : 0;
      for (let rang = 0; rang < 3; rang++) pixels[(y * zone.l + x) * 4 + rang] = composante(couleur, rang);
    }
  return { l: zone.l, h: zone.h, px: pixels };
}

/** Deux points par octet : le premier est dans la moitié basse. */
function lirePoint(carreaux, carreau, x, y) {
  const paire = carreaux[carreau * 32 + y * 4 + (x >> 1)] ?? 0;
  return x & 1 ? paire >> 4 : paire & 15;
}

/* ---- GBA ---- */

const ADRESSE_ROM = 0x08000000;
const PLAN_GBA = 20 * 18 * 2;
const CARREAUX_MAX = 0x4000;
const ZONE_GBA = { x: 8, y: 32, l: 144, h: 104 };

/** Une ligne de la table du jeu : l'adresse des carreaux, celle du plan, celle des couleurs. */
function ligneGba(octets, place) {
  const adresses = [0, 4, 8].map((o) => octets.readUInt32LE(place + o) - ADRESSE_ROM);
  if (adresses.some((a) => a < 0 || a >= octets.length - 64 || a & 3)) return null;
  const [carreaux, plan, couleurs] = adresses;
  const tailleCarreaux = octets.readUInt32LE(carreaux) >>> 8;
  if (octets[carreaux] !== 0x10 || !tailleCarreaux || tailleCarreaux > CARREAUX_MAX) return null;
  if (octets.readUInt32LE(plan) !== ((PLAN_GBA << 8) | 0x10) >>> 0) return null;
  return { carreaux, plan, couleurs, tailleCarreaux };
}

function dessinGba(octets, { carreaux, plan, couleurs, tailleCarreaux }) {
  const points = lz77(octets, carreaux, [tailleCarreaux])?.d;
  const places = lz77(octets, plan, [PLAN_GBA])?.d;
  if (!points || !places) return null;
  return assembler({
    colonnes: 20,
    plan: places,
    couleurs: octets.subarray(couleurs, couleurs + 64),
    zone: ZONE_GBA,
    // La palette 1 est celle du cadre, la 2 celle du fond.
    point: (carreau, x, y, palette) => (palette === 2 ? 16 : 0) + lirePoint(points, carreau, x, y),
  });
}

function deGba(chemin) {
  const octets = fs.readFileSync(chemin);
  const dessins = [];
  for (let place = 0; place + 12 < octets.length; place += 4) {
    const lignes = [];
    for (let ligne; (ligne = ligneGba(octets, place)); place += 12) lignes.push(ligne);
    if (lignes.length >= 8) dessins.push(...lignes.map((ligne) => dessinGba(octets, ligne)));
  }
  return dessins;
}

/* ---- DS ---- */

const ZONE_DS = { x: 8, y: 40, l: 152, h: 112 };
const genre = (fichier) => fichier.toString("latin1", 0, 4);

function dessinDs(carreaux, couleurs, plan) {
  const points = carreaux.subarray(carreaux.indexOf("RAHC") + 0x20);
  const debutPlan = plan.indexOf("NRCS") + 0x14;
  const places = plan.subarray(debutPlan, debutPlan + 21 * 20 * 2);
  // Les palettes du plan sont comptées à partir de celle que le jeu réserve aux boîtes.
  let premiere = 15;
  for (let i = 0; i < places.length; i += 2) premiere = Math.min(premiere, places.readUInt16LE(i) >> 12);
  return assembler({
    colonnes: 21,
    plan: places,
    couleurs: couleurs.subarray(couleurs.indexOf("TTLP") + 0x18),
    zone: ZONE_DS,
    point: (carreau, x, y, palette) => (palette - premiere) * 16 + lirePoint(points, carreau, x, y),
  });
}

function estPlanDeBoite(fichier) {
  if (genre(fichier) !== "RCSN") return false;
  const debut = fichier.indexOf("NRCS");
  return fichier.readUInt16LE(debut + 8) === 168 && fichier.readUInt16LE(debut + 10) === 160;
}

/** Diamant à SoulSilver : couleurs, carreaux et plan se suivent. Noir et Blanc : un plan pour tous. */
function dessinsDeLArchive(fichiers) {
  const plans = fichiers.flatMap((fichier, i) => (estPlanDeBoite(fichier) ? [i] : []));
  if (plans.length > 1)
    return plans
      .filter((i) => i > 1 && genre(fichiers[i - 1]) === "RGCN" && genre(fichiers[i - 2]) === "RLCN")
      .map((i) => dessinDs(fichiers[i - 1], fichiers[i - 2], fichiers[i]));
  if (!plans.length) return [];
  const suite = fichiers.slice(plans[0] + 1);
  const nombre = suite.findIndex((fichier) => genre(fichier) !== "RGCN");
  return suite
    .slice(0, Math.max(0, nombre))
    .map((carreaux, i) => dessinDs(carreaux, suite[nombre + i], fichiers[plans[0]]));
}

const ARCHIVES_DS = { nb: "a/1/1/6", nb2: "a/1/1/7", bb2: "a/1/1/7", bz: "a/1/1/7" };

function deDs(chemin, famille) {
  return ouvrirDs(chemin, (noms, lire) => {
    const nom = ARCHIVES_DS[famille] ?? noms.find((n) => n.endsWith("box/box.narc"));
    if (nom) return dessinsDeLArchive(narc(lire(nom)));
    // HeartGold et SoulSilver n'ont que des numéros : la bonne archive se reconnaît à ses plans.
    for (const numero of noms.filter((n) => n.startsWith("a/0/"))) {
      const dessins = dessinsDeLArchive(narc(lire(numero)));
      if (dessins.length >= 16) return dessins;
    }
    return [];
  });
}

/* ---- 3DS ---- */

const ARCHIVES_3DS = { xy: "a/1/0/4", oras: "a/1/0/3", sm: "a/1/3/5", usum: "a/1/3/9" };
/** Les formats de BCLIM et BFLIM, dans l'ordre de la puce graphique. */
const FORMATS = [7, 8, 9, 5, 6, 3, 1, 2, 4, 0, 12, 13, 10, 11];
const [LARGEUR_3DS, HAUTEUR_3DS, COTE_3DS] = [220, 210, 256];
const NOMBRE_3DS = 24;

function lireImage3ds(archive, pied) {
  const neuf = genre(archive.subarray(pied)) === "FLIM";
  const format = FORMATS[neuf ? archive[pied + 0x22] : archive.readUInt32LE(pied + 0x20)];
  const taille = archive.readUInt32LE(pied + 0x24);
  const lue = image(archive.subarray(pied - taille, pied), COTE_3DS, COTE_3DS, format);
  const couchee = neuf && archive[pied + 0x23] === 8;
  const pixels = Buffer.alloc(LARGEUR_3DS * HAUTEUR_3DS * 4, 255);
  for (let y = 0; y < HAUTEUR_3DS; y++)
    for (let x = 0; x < LARGEUR_3DS; x++) {
      const source = (couchee ? x * COTE_3DS + y : y * COTE_3DS + x) * 4;
      for (let rang = 0; rang < 3; rang++) pixels[(y * LARGEUR_3DS + x) * 4 + rang] = lue.px[source + rang];
    }
  return { l: LARGEUR_3DS, h: HAUTEUR_3DS, px: pixels };
}

/** Le nom d'un fichier n'est gardé que par cette empreinte dans les archives d'Alola. */
const empreinteSarc = (nom) =>
  [...nom].reduce((somme, lettre) => (Math.imul(somme, 0x65) + lettre.charCodeAt(0)) >>> 0, 0);

/** Où finit chaque « box_wpNN.bflim » d'une archive SARC, dans l'ordre de leurs numéros. */
function piedsSarc(archive) {
  const debut = archive.indexOf("SARC");
  if (debut < 0) return [];
  const donnees = debut + archive.readUInt32LE(debut + 0x0c);
  const table = debut + 0x14;
  const fins = new Map();
  for (let i = 0; i < archive.readUInt16LE(table + 6); i++) {
    const entree = table + 12 + i * 16;
    fins.set(archive.readUInt32LE(entree), donnees + archive.readUInt32LE(entree + 12));
  }
  return Array.from({ length: NOMBRE_3DS }, (_, i) =>
    fins.get(empreinteSarc(`timg/box_wp${String(i + 1).padStart(2, "0")}.bflim`)),
  )
    .filter(Boolean)
    .map((fin) => fin - 0x28);
}

/** Dans une archive de Kalos ou de Hoenn, les images se suivent dans l'ordre de leurs noms. */
function piedsDarc(archive) {
  const pieds = [];
  for (let pied = 0; (pied = archive.indexOf("CLIM", pied, "latin1")) >= 0; pied += 4)
    if (
      archive.readUInt16LE(pied + 0x1c) === LARGEUR_3DS &&
      archive.readUInt16LE(pied + 0x1e) === HAUTEUR_3DS
    )
      pieds.push(pied);
  return pieds.slice(0, NOMBRE_3DS);
}

function de3ds(chemin, famille) {
  const jeu = new Rom(chemin);
  try {
    const archives = jeu.garc(ARCHIVES_3DS[famille]);
    for (let i = 0; i < archives.n; i++) {
      const archive = archives.fichier(i);
      const pieds = famille === "xy" || famille === "oras" ? piedsDarc(archive) : piedsSarc(archive);
      if (pieds.length >= 16) return pieds.map((pied) => lireImage3ds(archive, pied));
    }
    return [];
  } finally {
    jeu.fermer();
  }
}

/* ---- Ce qui est gardé ---- */

const COLONNES = 6;
const RANGEES = 4;

/** La couleur moyenne de 6 × 4 zones : assez pour reconnaître le même fond dans deux jeux. */
function resumer({ l, h, px: pixels }) {
  const sommes = Array.from({ length: COLONNES * RANGEES }, () => [0, 0, 0, 0]);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < l; x++) {
      const zone = sommes[Math.floor((y * RANGEES) / h) * COLONNES + Math.floor((x * COLONNES) / l)];
      for (let rang = 0; rang < 3; rang++) zone[rang] += pixels[(y * l + x) * 4 + rang];
      zone[3]++;
    }
  return sommes.map(([r, v, b, n]) => [r, v, b].map((somme) => Math.round(somme / n)));
}

/** Celle du cadre : la moyenne du fond, assez sombre pour y lire du blanc. */
function couleurDuCadre(resume) {
  const moyenne = [0, 1, 2].map((rang) => resume.reduce((s, zone) => s + zone[rang], 0) / resume.length);
  const clarte = (moyenne[0] * 0.3 + moyenne[1] * 0.59 + moyenne[2] * 0.11) / 255;
  const part = Math.min(1, 0.4 / Math.max(clarte, 0.01));
  return `rgb(${moyenne.map((valeur) => Math.round(valeur * part)).join(" ")})`;
}

const LECTEURS = { "3ds": de3ds, ds: deDs, gba: deGba };
const index = (cle) => path.join(dossier, `${cle}.json`);
const imageDe = (cle, numero) => path.join(dossier, `${cle}-${numero}.png`);

function extraire({ cle, chemin }) {
  let dessins = [];
  try {
    dessins = LECTEURS[rom.consoleDe(cle)](chemin, rom.famille(cle)).filter(Boolean);
  } catch (erreur) {
    console.error(`Fonds de ${cle} :`, erreur.message);
  }
  fs.mkdirSync(dossier, { recursive: true });
  dessins.forEach((dessin, numero) => fs.writeFileSync(imageDe(cle, numero), png(dessin)));
  ecrire(index(cle), { version: VERSION, resumes: dessins.map(resumer) });
}

const lireIndex = (cle) => {
  const lu = lireSansSouci(index(cle), null);
  return lu?.version === VERSION ? lu.resumes : null;
};

/** Un jeu à la fois, pour ne pas figer la fenêtre pendant la première lecture. */
async function preparer(jeux) {
  for (const jeu of jeux) {
    if (lireIndex(jeu.cle) || !fs.existsSync(jeu.chemin)) continue;
    await new Promise(setImmediate);
    extraire(jeu);
  }
}

const ECART_MAX = 9;

function semblables(un, autre) {
  let ecart = 0;
  un.forEach((zone, i) => zone.forEach((valeur, rang) => (ecart += Math.abs(valeur - autre[i][rang]))));
  return ecart / (un.length * 3) < ECART_MAX;
}

/** Les fonds de chaque jeu. « double » : un jeu d'avant dans la liste a déjà le même. */
function lister(cles) {
  const vus = [];
  return cles
    .map((jeu) => ({
      jeu,
      fonds: (lireIndex(jeu) ?? []).map((resume) => {
        const double = vus.some((autre) => semblables(resume, autre));
        if (!double) vus.push(resume);
        return { couleur: couleurDuCadre(resume), double };
      }),
    }))
    .filter(({ fonds }) => fonds.length);
}

/** Le premier de ces jeux qui a ce fond : un thème le demande sans savoir quels jeux a le joueur. */
async function trouver(jeux, numero) {
  for (const jeu of jeux) {
    await preparer([jeu]);
    if (lireIndex(jeu.cle)?.[numero]) return imageDe(jeu.cle, numero);
  }
  return null;
}

module.exports = { preparer, lister, trouver, imageDe, dessinsDeLArchive, semblables, couleurDuCadre };
