// Cris des jeux GBA. Les tables n'ont pas la même place d'une version à l'autre : on les reconnaît à leur
// contenu.
const fs = require("fs");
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
  rom[ou] === 0x20 && rom[ou + 1] === 60 && rom[ou + 7] === 0x08 && rom.readUInt32LE(ou + 8) === 0x00ff00ff;

function tableDesCris(rom) {
  for (let ou = 0; ou + CRIS * ENTREE < rom.length; ou += 4)
    if (estCri(rom, ou) && estCri(rom, ou + ENTREE) && estCri(rom, ou + (CRIS - 1) * ENTREE)) return ou;
  return -1;
}

function ouvrir(chemin) {
  const rom = fs.readFileSync(chemin);
  const cris = tableDesCris(rom);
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
    if (place === undefined) return null;
    const son = rom.readUInt32LE(cris + place * ENTREE + 4) - ROM;
    const nombre = rom.readUInt32LE(son + 12) + 1;
    const octets = rom.subarray(son + 16);
    const echantillons = rom[son] === 1 ? differencesGba(octets, nombre) : pcm8(octets.subarray(0, nombre));
    return wav(echantillons, Math.round(rom.readUInt32LE(son + 4) / 1024));
  };
}

module.exports = { ouvrir };
