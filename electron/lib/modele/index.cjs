// Modèle 3D d'un Pokémon, lu dans la ROM du joueur, posé comme au début de son animation d'attente.
// Formats : BCH (génération 6) et GFModel (génération 7), d'après SPICA de gdkchan (domaine public).
const { paquet, u16 } = require("./octets.cjs");
const { modele7, pose7, programme7, textures7 } = require("./generation7.cjs");
const { modele6, pose6, textures6 } = require("./generation6.cjs");
const { poser } = require("./pose.cjs");

/** Archive des modèles : premier fichier après la table, et nombre de fichiers par Pokémon. */
const ARCHIVES = {
  xy: { garc: "a/0/0/7", debut: 4, pas: 8 },
  oras: { garc: "a/0/0/8", debut: 3, pas: 8 },
  sm: { garc: "a/0/9/4", debut: 1, pas: 9 },
  usum: { garc: "a/0/9/4", debut: 1, pas: 9 },
};

/**
 * Rang du modèle dans l'archive. La table donne, par espèce : premier modèle, nombre, puis 2 = la
 * femelle a le sien, 4 = plusieurs formes.
 */
function rang(table, especes, espece, forme, femelle) {
  const place = (espece - 1) * 4;
  const nombre = table[place + 2];
  const drapeaux = table[place + 3];
  if (espece < 1 || espece > especes || !nombre) return null;
  const premier = u16(table, place);
  const genre = drapeaux & 2 ? 1 : 0;
  const k = forme > 0 ? (drapeaux & 4 ? forme + genre : genre) : femelle ? genre : 0;
  return { base: premier, rang: premier + (k < nombre ? k : 0) };
}

/** La table compte quatre octets par espèce, plus une ligne de fin, puis deux par modèle. */
const nombre = (table, n, A) => (table.length - 2 * ((n - A.debut) / A.pas)) / 4 - 1;

/** Rang de l'attente et des gestes parmi les mouvements de combat, le même dans tous les jeux 3DS. */
const ATTENTE = 0;
/** Pour chaque geste, du plus voulu au moins voulu. Ceux qui volent sortent de leur Ball autrement. */
const GESTES = { sortie: [[3, 4, 5], [6]], cri: [[12], [8]] };

const lireGestes = (poseDe) =>
  Object.fromEntries(
    Object.entries(GESTES).flatMap(([nom, choix]) => {
      const poses = choix.map((rangs) => rangs.map(poseDe)).find((suite) => suite.every(Boolean));
      return poses ? [[nom, poses]] : [];
    }),
  );

/** Les jeux d'Alola contiennent la marche de chaque Pokémon, sans jamais la montrer. */
const MARCHE = { fichier: 6, rang: 2 };

/** Le modèle, ses mouvements et ses textures, tels que le jeu les range. */
function lireModele(rom, famille, { espece, forme = 0, femelle, brillant, gestes, marche }) {
  const archives = ARCHIVES[famille];
  if (!archives) return null;
  const garc = rom.garc(archives.garc);
  const table = garc.fichier(0);
  const rangModele = rang(table, nombre(table, garc.n, archives), espece, forme, femelle);
  if (!rangModele) return null;
  // Une forme qui ne change que les couleurs reprend le maillage et l'animation de la forme de base.
  const lire = (numero, accepte) => {
    for (const x of [rangModele.rang, rangModele.base]) {
      const p = paquet(garc.fichier(archives.debut + x * archives.pas + numero));
      if (accepte(p)) return p;
    }
    return [];
  };
  const sept = famille === "sm" || famille === "usum";
  const [TEXTURES, COULEURS, POSES] = sept ? [1, 2, 4] : [2, 3, 5];
  const modele = lire(0, (p) => p[0]?.length > 64);
  const tex = lire(brillant ? COULEURS : TEXTURES, (p) => p.some((x) => x.length > 64));
  const anim = lire(POSES, (p) => p[0]?.length > 64);
  const textures = Object.assign({}, ...tex.map(sept ? textures7 : textures6));
  if (!modele.length) return null;
  const lu = sept
    ? modele7(modele[0], [...paquet(modele[2]), ...paquet(modele[3])].map(programme7))
    : modele6(modele[0]);
  const poseDe = (numero) => (sept ? pose7(anim[numero]) : pose6(anim[0], numero));
  const mouvements = gestes ? lireGestes(poseDe) : {};
  const pas = marche && sept && pose7(lire(MARCHE.fichier, (p) => p[MARCHE.rang]?.length > 64)[MARCHE.rang]);
  if (pas) mouvements.marche = [pas];
  return { lu, pose: poseDe(ATTENTE), gestes: mouvements, textures };
}

/** Le modèle figé au début de son animation. */
function charger(rom, famille, quoi) {
  const modele = lireModele(rom, famille, quoi);
  if (!modele) return null;
  const { lu, pose, textures } = modele;
  return { parties: poser(lu, pose), textures, os: lu.os };
}

module.exports = { ARCHIVES, rang, nombre, charger, lireModele };
