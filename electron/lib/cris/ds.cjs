// Cris des jeux DS : l'archive de sons SDAT a un groupe d'ondes par Pokémon, rangé à son numéro.
const fs = require("fs");
const { wav, pcm8, pcm16, ima } = require("./onde.cjs");

const DECODER = [pcm8, pcm16, ima];
const GROUPES = 3;

function archive(rom) {
  const table = rom.readUInt32LE(0x48);
  const nombre = rom.readUInt32LE(0x4c) / 8;
  for (let i = 0; i < nombre; i++) {
    const debut = rom.readUInt32LE(table + 8 * i);
    if (rom.toString("latin1", debut, debut + 4) === "SDAT")
      return rom.subarray(debut, rom.readUInt32LE(table + 8 * i + 4));
  }
  return null;
}

/** Un hack range ses Pokémon en plus à sa façon. */
const internes = (famille) =>
  new Map(
    famille === "bb2"
      ? Object.entries(require("../hacks.json").IMWE.national).map(([interne, vrai]) => [
          vrai,
          Number(interne),
        ])
      : [],
  );

function ouvrir(chemin, famille) {
  const sons = archive(fs.readFileSync(chemin));
  if (!sons) return null;
  const infos = sons.readUInt32LE(0x18);
  const fichiers = sons.readUInt32LE(0x20) + 12;
  const groupes = infos + sons.readUInt32LE(infos + 8 + 4 * GROUPES);
  const rangs = internes(famille);
  return (numeroNational) => {
    const espece = rangs.get(numeroNational) ?? numeroNational;
    if (espece >= sons.readUInt32LE(groupes)) return null;
    const groupe = sons.readUInt32LE(groupes + 4 + 4 * espece);
    if (!groupe) return null;
    const numero = sons.readUInt32LE(infos + groupe) & 0xffffff;
    const debut = sons.readUInt32LE(fichiers + 16 * numero);
    const onde = debut + sons.readUInt32LE(debut + 0x3c);
    const mots = sons.readUInt16LE(onde + 6) + sons.readUInt32LE(onde + 8);
    const octets = sons.subarray(onde + 12, onde + 12 + 4 * mots);
    return wav(DECODER[sons[onde]](octets), sons.readUInt16LE(onde + 2));
  };
}

module.exports = { ouvrir };
