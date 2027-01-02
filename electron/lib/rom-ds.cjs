// Accès direct aux fichiers d'une ROM DS gardée en mémoire. Les morceaux rendus sont des vues : y écrire
// change la ROM, à taille égale. Rien n'est donc jamais déplacé.
const { Souci } = require("./util.cjs");

const abimee = () => new Souci("La ROM est abîmée : ses fichiers internes sont illisibles.");

/** Une vue sur [debut, fin[, refusée si elle sort du tampon. */
function vue(octets, debut, fin) {
  if (debut > fin || fin > octets.length) throw abimee();
  return octets.subarray(debut, fin);
}

/** Le contenu d'un fichier, par son chemin dans la cartouche : « a/0/1/6 ». */
function fichier(rom, chemin) {
  const noms = rom.readUInt32LE(0x40);
  const places = rom.readUInt32LE(0x48);
  let dossier = 0xf000;
  for (const nom of chemin.split("/")) {
    const entree = noms + (dossier & 0xfff) * 8;
    let ici = noms + rom.readUInt32LE(entree);
    let numero = rom.readUInt16LE(entree + 4);
    let trouve = null;
    while (trouve === null && rom[ici]) {
      const longueur = rom[ici] & 0x7f;
      const sousDossier = rom[ici] > 0x7f;
      const lu = rom.toString("latin1", ici + 1, ici + 1 + longueur);
      ici += 1 + longueur;
      if (lu === nom) trouve = sousDossier ? rom.readUInt16LE(ici) : numero;
      if (sousDossier) ici += 2;
      else numero++;
    }
    if (trouve === null) throw abimee();
    dossier = trouve;
  }
  const place = places + dossier * 8;
  return vue(rom, rom.readUInt32LE(place), rom.readUInt32LE(place + 4));
}

/** Les fichiers rangés dans une archive NARC. */
function narc(octets) {
  if (octets.toString("latin1", 0, 4) !== "NARC") throw abimee();
  const nombre = octets.readUInt32LE(0x18);
  const noms = 0x10 + octets.readUInt32LE(0x14);
  const debut = noms + octets.readUInt32LE(noms + 4) + 8;
  return Array.from({ length: nombre }, (_, i) =>
    vue(octets, debut + octets.readUInt32LE(0x1c + i * 8), debut + octets.readUInt32LE(0x20 + i * 8)),
  );
}

/** Les lignes d'un fichier de textes de la génération 5. */
function textes(octets) {
  const nombre = octets.readUInt16LE(2);
  const section = octets.readUInt32LE(12);
  return Array.from({ length: nombre }, (_, i) => {
    const debut = section + octets.readUInt32LE(section + 4 + i * 8);
    const longueur = octets.readUInt16LE(section + 8 + i * 8);
    if (!longueur) return "";
    // Le dernier caractère vaut toujours 0xFFFF : il donne la clé, qui tourne d'un caractère à l'autre.
    let cle = octets.readUInt16LE(debut + (longueur - 1) * 2) ^ 0xffff;
    let ligne = "";
    for (let k = longueur - 1; k >= 0; k--) {
      const c = octets.readUInt16LE(debut + k * 2) ^ cle;
      if (c !== 0xffff) ligne = String.fromCharCode(c) + ligne;
      cle = ((cle >>> 3) | (cle << 13)) & 0xffff;
    }
    return ligne;
  });
}

module.exports = { fichier, narc, textes };
