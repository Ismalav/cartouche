// Les badges déjà gagnés, lus en mémoire. En génération 7, les cristaux Z des épreuves et des doyens en
// tiennent lieu.
// Places GBA : Ironmon-Tracker (besteon). Places DS : NDS-Ironmon-Tracker (Brian0255). Places 3DS :
// retrouvées en comparant la sauvegarde et la mémoire, et recoupées avec Citra-Tracker-v2.
const rpc = require("./rpc.cjs");
const { BOSS } = require("./boss.cjs");
const { reglesDe } = require("./familles.cjs");

/** Type de chaque arène, dans l'ordre des badges du jeu. */
const SINNOH = "ROCK GRASS FIGHTING WATER GHOST STEEL ICE ELECTRIC";
const KANTO = "ROCK WATER ELECTRIC GRASS POISON PSYCHIC FIRE GROUND";
const JOHTO = "FLYING BUG NORMAL GHOST FIGHTING STEEL ICE DRAGON";
const ARENES = {
  rb: KANTO,
  j: KANTO,
  oa: `${JOHTO} ${KANTO}`,
  c: `${JOHTO} ${KANTO}`,
  rs: "ROCK FIGHTING ELECTRIC FIRE NORMAL FLYING PSYCHIC WATER",
  e: "ROCK FIGHTING ELECTRIC FIRE NORMAL FLYING PSYCHIC WATER",
  el: "ROCK FIGHTING ELECTRIC FIRE NORMAL FLYING PSYCHIC WATER",
  ie: "ROCK FIGHTING ELECTRIC FIRE NORMAL FLYING PSYCHIC WATER",
  frlg: KANTO,
  dp: SINNOH,
  pt: SINNOH,
  rp: SINNOH,
  hgss: `${JOHTO} ${KANTO}`,
  sg: `${JOHTO} ${KANTO}`,
  // Dans l'ordre des niveaux : Morgane se bat avant Koga.
  rr: "ROCK WATER ELECTRIC GRASS PSYCHIC POISON FIRE DRAGON",
  // Pas des badges : les boss de l'histoire, chacun avec le type de son équipe.
  wt: "FIRE DARK DRAGON GHOST GHOST DRAGON FIGHTING DARK FIRE DRAGON",
  nb: "GRASS NORMAL BUG ELECTRIC GROUND FLYING ICE DRAGON",
  nb2: "NORMAL POISON BUG ELECTRIC GROUND FLYING DRAGON WATER",
  bb2: "NORMAL POISON BUG ELECTRIC GROUND FLYING DRAGON WATER",
  bz: "NORMAL POISON BUG ELECTRIC GROUND FLYING DRAGON WATER",
  xy: "BUG ROCK FIGHTING GRASS ELECTRIC FAIRY PSYCHIC ICE",
  oras: "ROCK FIGHTING ELECTRIC FIRE NORMAL FLYING PSYCHIC WATER",
  sm: "NORMAL FIGHTING WATER FIRE GRASS ROCK ELECTRIC GHOST DARK GROUND DRAGON",
  usum: "NORMAL FIGHTING WATER FIRE GRASS ROCK ELECTRIC GHOST DARK DRAGON FAIRY GROUND",
};

/** Numéro de chaque cristal Z ; la version rangée dans le sac est 31 plus loin. */
const CRISTAUX = {
  NORMAL: 776,
  FIRE: 777,
  WATER: 778,
  ELECTRIC: 779,
  GRASS: 780,
  FIGHTING: 782,
  GROUND: 784,
  ROCK: 788,
  GHOST: 789,
  DRAGON: 790,
  DARK: 791,
  FAIRY: 793,
};

const PLACES = {
  xy: { badges: 0x8c6a6a0 },
  oras: { badges: 0x8c6ddd4 },
  sm: { cristaux: 0x330d669c, sac: 0x330d647c, garde: 0x330d6714 },
  usum: { cristaux: 0x330126c8, sac: 0x330124a8, garde: 0x3301275c },
};
const POCHE = 35;

const LECTURES_DE_SUITE = 3;

/**
 * Au début d'un combat, certains jeux écrasent cette mémoire : une lecture n'est crue qu'après s'être
 * répétée. « releve » : { badges, lus, fois }, gardé d'une lecture à l'autre.
 */
function confirmer(releve, lus) {
  const cle = JSON.stringify(lus);
  releve.fois = cle === releve.lus ? releve.fois + 1 : 1;
  releve.lus = cle;
  if (lus && releve.fois >= LECTURES_DE_SUITE) releve.badges = lus;
}

/** À Johto, huit badges de plus attendent après la Ligue. */
const aKanto = (famille) => ["hgss", "oa", "c"].includes(reglesDe(famille));

const types = (famille) => ARENES[famille].split(" ");

/** Un badge par bit, du premier au dernier. */
const bits = (octets) => [...octets].flatMap((o) => Array.from({ length: 8 }, (_, i) => !!((o >> i) & 1)));

function depuisSac(famille, octets) {
  const ids = new Set(
    Array.from({ length: octets.length >> 2 }, (_, i) => octets.readUInt32LE(i * 4)).flatMap((v) =>
      (v >>> 10) & 0x3ff ? [v & 0x3ff] : [],
    ),
  );
  return types(famille).map((t) => ids.has(CRISTAUX[t]) || ids.has(CRISTAUX[t] + 31));
}

/** Jeux 3DS. null tant que la partie n'est pas chargée. */
async function lire3ds(famille) {
  const place = PLACES[famille];
  if (place.badges) return bits((await rpc.lireMemoire(place.badges, 4)).subarray(0, 1));
  if ((await rpc.lireMemoire(place.garde, 4)).readUInt32LE() !== place.sac) return null;
  return depuisSac(famille, await rpc.lireMemoire(place.cristaux, POCHE * 4));
}

/**
 * Combien de boss de la liste sont battus d'après les badges. À Johto, les badges de Kanto viennent
 * après la Ligue : ils ne comptent pas.
 */
function bossBattus(famille, pris) {
  if (famille === "usum") {
    // Ultra-Necrozma ne donne rien : ceux d'après disent qu'il est battu.
    const n = pris.findIndex((x) => !x);
    const faits = n < 0 ? pris.length : n;
    return faits > 10 ? faits + 1 : faits;
  }
  return pris.slice(0, aKanto(famille) ? 8 : undefined).filter(Boolean).length;
}

/** Pour la fiche : le type et le nom de chaque arène, et si son badge est gagné. */
function decrire(famille, pris) {
  const noms = BOSS[famille].filter((b) => !/Necrozma/.test(b.nom)).map((b) => b.nom);
  return types(famille).map((type, i) => ({
    type,
    nom: aKanto(famille) && i > 7 ? null : (noms[i] ?? null),
    pris: !!pris[i],
  }));
}

module.exports = { ARENES, bits, confirmer, depuisSac, lire3ds, bossBattus, decrire };
