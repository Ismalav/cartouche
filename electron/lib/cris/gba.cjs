// Cris des jeux GBA. Les tables n'ont pas la même place d'une version à l'autre : on les reconnaît à leur
// contenu.
const fs = require("fs");
const { dernierPokemon } = require("../familles.cjs");
const { wav, pcm8, differencesGba } = require("./onde.cjs");

const ROM = 0x08000000;
const ENTREE = 12;
const CRIS = 388;
const JOHTO = 251;
/** Les espèces de Hoenn commencent à ce numéro interne ; avant, 25 places vides. */
const PREMIER_INTERNE = 277;

const motif = (valeurs) => Buffer.from(Uint16Array.from(valeurs).buffer);

/** Plusieurs tables commencent par 1, 2, 3 : la bonne donne 252 à la première espèce de Hoenn. */
function tableNationale(rom) {
  const debut = motif([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  for (let ou = rom.indexOf(debut); ou >= 0; ou = rom.indexOf(debut, ou + 2))
    if (rom.readUInt16LE(ou + 2 * (PREMIER_INTERNE - 1)) === JOHTO + 1) return ou;
  return -1;
}

const estCri = (rom, ou) =>
  rom[ou] === 0x20 &&
  rom[ou + 1] === 60 &&
  [0x08, 0x09].includes(rom[ou + 7]) &&
  rom.readUInt32LE(ou + 8) === 0x00ff00ff;

function tableDesCris(rom) {
  for (let ou = 0; ou + CRIS * ENTREE < rom.length; ou += 4)
    if (estCri(rom, ou) && estCri(rom, ou + ENTREE) && estCri(rom, ou + (CRIS - 1) * ENTREE)) return ou;
  return -1;
}

function criDe(rom, cris, place) {
  const son = rom.readUInt32LE(cris + place * ENTREE + 4) - ROM;
  const nombre = rom.readUInt32LE(son + 12) + 1;
  const octets = rom.subarray(son + 16);
  const echantillons = rom[son] === 1 ? differencesGba(octets, nombre) : pcm8(octets.subarray(0, nombre));
  return wav(echantillons, Math.round(rom.readUInt32LE(son + 4) / 1024));
}

/** Inclement Emerald range ses cris dans l'ordre du Pokédex. */
const DANS_L_ORDRE = ["ie"];

/**
 * SoulGold et Wishes of Tomorrow notent le cri dans la fiche de chaque espèce : la table ne compte que celles
 * du jeu. « auteur » : les espèces inventées, sans numéro national, dans l'ordre de leurs numéros ici.
 */
const FICHES = {
  sg: { debut: 0x7dd964, taille: 288, nombre: 1578, cri: 64, national: 66 },
  wt: {
    debut: 0x7400d8,
    taille: 260,
    nombre: 1610,
    cri: 57,
    national: 60,
    auteur: [1574, 1575, 1576, 1602, 1603, 1604, 1605, 1606, 1607],
  },
};
const PREMIER_AUTEUR = 1026;

function crisParEspece(rom, { debut, taille, nombre, cri, national, auteur = [] }) {
  const places = new Map();
  for (let i = 1; i < nombre; i++) {
    const rang = auteur.indexOf(i);
    const numero = rang < 0 ? rom.readUInt16LE(debut + i * taille + national) : PREMIER_AUTEUR + rang;
    const sien = rom.readUInt16LE(debut + i * taille + cri);
    if (numero && sien && !places.has(numero)) places.set(numero, sien - 1);
  }
  return places;
}

/**
 * Radical Red range un cri par numéro du jeu, et laisse 25 places vides au milieu. « nationaux » : le numéro
 * national de chaque espèce. « auteur » : celle de l'auteur, et son numéro ici.
 */
const RADICAL = { cris: 0x17c2f6c, nationaux: 0x18218f0, nombre: 1376, auteur: [1375, 1026] };

function crisDeRadical(rom) {
  const { cris, nationaux, nombre, auteur } = RADICAL;
  const places = new Map([auteur.toReversed()]);
  for (let i = nombre - 1; i; i--) places.set(rom.readUInt16LE(nationaux + 2 * (i - 1)), i);
  return (espece) => (places.has(espece) ? criDe(rom, cris, places.get(espece)) : null);
}

function ouvrir(chemin, famille) {
  const rom = fs.readFileSync(chemin);
  if (famille === "rr") return crisDeRadical(rom);
  const cris = tableDesCris(rom);
  if (cris >= 0 && FICHES[famille]) {
    const places = crisParEspece(rom, FICHES[famille]);
    return (espece) => (places.has(espece) ? criDe(rom, cris, places.get(espece)) : null);
  }
  if (cris >= 0 && DANS_L_ORDRE.includes(famille))
    return (espece) => (espece <= dernierPokemon(famille) ? criDe(rom, cris, espece - 1) : null);
  const nationaux = tableNationale(rom);
  const deHoenn = rom.indexOf(motif([273, 274, 275, 270, 271, 272, 276]));
  if (cris < 0 || nationaux < 0 || deHoenn < 0) return null;
  const places = new Map();
  for (let i = 0; i < CRIS - JOHTO; i++) {
    const national = rom.readUInt16LE(nationaux + 2 * (PREMIER_INTERNE - 1 + i));
    if (national > JOHTO && national <= 386) places.set(national, rom.readUInt16LE(deHoenn + 2 * i));
  }
  return (espece) => {
    const place = espece <= JOHTO ? espece - 1 : places.get(espece);
    return place === undefined ? null : criDe(rom, cris, place);
  };
}

module.exports = { ouvrir };
