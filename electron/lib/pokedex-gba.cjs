// Emerald Legacy a agrandi une poche du sac : dans sa sauvegarde, les deux copies du Pokédex « vu » ne sont
// plus là où PKHeX les écrit. À l'ancienne place, il y a des Baies. Tout le reste de ce que l'outil de la
// banque touche, boîtes et équipe, n'a pas bougé.
const BLOC = 0x1000;
const UTILE = 0xf80;
const NUMERO = 0xff4;
const SOMME = 0xff6;
const LONGUEUR = 52;
/** L'original, dans le bloc 0 : le jeu exige que les copies lui soient identiques. */
const VU = 0x5c;
/** Le bloc, la place où PKHeX écrit, puis la vraie. */
const COPIES = [
  { numero: 1, ancienne: 0x988, vraie: 0xaf0 },
  { numero: 4, ancienne: 0x3b24 - 3 * UTILE, vraie: 0x3b34 - 3 * UTILE },
];

function somme(bloc) {
  let total = 0;
  for (let i = 0; i < UTILE; i += 4) total = (total + bloc.readUInt32LE(i)) >>> 0;
  return ((total >>> 16) + total) & 0xffff;
}

/** « apres » : la sauvegarde sortie de l'outil. Rend la même, avec le Pokédex à sa vraie place. */
function replacer(avant, apres) {
  const octets = Buffer.from(apres);
  // Le jeu garde ses deux dernières sauvegardes, en deux fois 14 blocs : seule celle en cours a changé.
  for (const debut of [0, 14 * BLOC]) {
    if (avant.subarray(debut, debut + 14 * BLOC).equals(apres.subarray(debut, debut + 14 * BLOC))) continue;
    const bloc = (numero) =>
      Array.from({ length: 14 }, (_, i) => octets.subarray(debut + i * BLOC, debut + (i + 1) * BLOC)).find(
        (b) => b.readUInt16LE(NUMERO) === numero,
      );
    for (const { numero, ancienne, vraie } of COPIES) {
      const cible = bloc(numero);
      const place = cible.byteOffset - octets.byteOffset + ancienne;
      avant.copy(cible, ancienne, place, place + LONGUEUR);
      bloc(0).copy(cible, vraie, VU, VU + LONGUEUR);
      cible.writeUInt16LE(somme(cible), SOMME);
    }
  }
  return octets;
}

module.exports = { replacer, somme };
