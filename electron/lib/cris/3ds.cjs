// Cris des jeux 3DS : une archive de sons, et dans le programme du jeu une table qui donne à chaque Pokémon
// sa place dans l'archive.
const { Rom } = require("../romfs.cjs");
const { dernierPokemon } = require("../familles.cjs");
const { wav, pcm8, pcm16, dsp } = require("./onde.cjs");

const ARCHIVES = { xy: "a/1/0/1", oras: "a/1/0/0", sm: "a/0/7/3", usum: "a/0/7/3" };
const LIGNE = 20;
/** Place des sept premiers Pokémon après celle de Bulbizarre : Florizarre et Dracaufeu ont des Méga. */
const DEBUT = [0, 1, 2, 4, 5, 6, 9];

/** Compression du programme : elle se lit de la fin vers le début. */
function decompresser(source) {
  const bas = source.readUInt32LE(source.length - 8);
  const sortie = Buffer.alloc(source.length + source.readUInt32LE(source.length - 4));
  source.copy(sortie);
  const fin = source.length - (bas & 0xffffff);
  let lu = source.length - (bas >>> 24);
  let ecrit = sortie.length;
  while (lu > fin) {
    let drapeaux = sortie[--lu];
    for (let bit = 0; bit < 8 && lu > fin; bit++, drapeaux <<= 1) {
      if (!(drapeaux & 0x80)) {
        sortie[--ecrit] = sortie[--lu];
        continue;
      }
      lu -= 2;
      const paire = sortie.readUInt16LE(lu);
      const recul = (paire & 0xfff) + 3;
      for (let reste = (paire >> 12) + 3; reste; reste--) {
        ecrit--;
        sortie[ecrit] = sortie[ecrit + recul];
      }
    }
  }
  return sortie;
}

function programme(rom) {
  const UNITE = 0x200;
  const exefs = rom.ncch + rom.lire(rom.ncch + 0x1a0, 4).readUInt32LE() * UNITE;
  const entete = rom.lire(exefs, UNITE);
  for (let i = 0; i < 128; i += 16)
    if (entete.toString("latin1", i, i + 5) === ".code") {
      const code = rom.lire(exefs + UNITE + entete.readUInt32LE(i + 8), entete.readUInt32LE(i + 12));
      const compresse = rom.lire(rom.ncch + UNITE + 0x0d, 1)[0] & 1;
      return compresse ? decompresser(code) : code;
    }
  throw new Error("Programme absent");
}

/** L'archive commence par des partitions ; les sons viennent ensuite. */
function premierSon(archive) {
  let bas = 0;
  let haut = archive.n - 1;
  while (bas < haut) {
    const milieu = (bas + haut) >> 1;
    if (archive.fichier(milieu).toString("latin1", 0, 4) === "CSEQ") bas = milieu + 1;
    else haut = milieu;
  }
  return bas;
}

function tableDesPlaces(code, premier) {
  for (let ou = 0; ou + DEBUT.length * LIGNE < code.length; ou += 2)
    if (DEBUT.every((ecart, i) => code.readUInt16LE(ou + i * LIGNE) === premier + ecart)) return ou;
  return -1;
}

function decoder(fichier) {
  const onde = fichier.subarray(fichier.indexOf("CWAV"));
  const infos = onde.readUInt32LE(0x18);
  const donnees = onde.readUInt32LE(0x24) + 8;
  const canaux = infos + 0x1c;
  const canal = canaux + onde.readUInt32LE(canaux + 8);
  const octets = onde.subarray(donnees + onde.readUInt32LE(canal + 4));
  const nombre = onde.readUInt32LE(infos + 0x14);
  const frequence = onde.readUInt32LE(infos + 0x0c);
  const genre = onde[infos + 8];
  if (genre === 0) return wav(pcm8(octets.subarray(0, nombre)), frequence);
  if (genre === 1) return wav(pcm16(octets.subarray(0, 2 * nombre)), frequence);
  if (genre !== 2) return null;
  const reglage = canal + onde.readUInt32LE(canal + 12);
  const coefficients = Array.from({ length: 16 }, (_, i) => onde.readInt16LE(reglage + 2 * i));
  return wav(dsp(octets, coefficients, nombre), frequence);
}

function ouvrir(chemin, famille) {
  const lire = (faire) => {
    const rom = new Rom(chemin);
    try {
      return faire(rom);
    } finally {
      rom.fermer();
    }
  };
  const places = lire((rom) => {
    const code = programme(rom);
    const table = tableDesPlaces(code, premierSon(rom.garc(ARCHIVES[famille])));
    if (table < 0) return null;
    // Une copie : sinon tout le programme du jeu resterait en mémoire.
    const derniere = dernierPokemon(famille);
    return Array.from({ length: derniere }, (_, i) => code.readUInt16LE(table + i * LIGNE));
  });
  if (!places) return null;
  return (espece) => {
    const place = places[espece - 1];
    return place === undefined ? null : lire((rom) => decoder(rom.garc(ARCHIVES[famille]).fichier(place)));
  };
}

module.exports = { ouvrir };
