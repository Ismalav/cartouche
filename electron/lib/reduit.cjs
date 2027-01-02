// Un Pokémon tel que le moteur de Radical Red 4.1 le range : en clair et dans l'ordre pour l'équipe, réduit à
// 58 octets dans les boîtes, où les attaques tiennent sur dix bits et où les PP se retrouvent toutes seules.
const TAILLE = 58;
const SURNOM = { debut: 8, longueur: 10 };
const DRESSEUR = { debut: 20, longueur: 7 };
/** La dernière espèce du jeu, plus un. */
const ESPECES = 1376;

/** Dans une boîte : l'espèce et ce qui la suit, les attaques, l'effort, puis la rencontre et les gènes. */
const [CROISSANCE, ATTAQUES, EFFORT, DIVERS] = [28, 39, 44, 50];
/** Les mêmes dans l'équipe. */
const EQUIPE = { croissance: 32, attaques: 44, effort: 56, divers: 68 };
/** Le jeu range la vitesse avant les deux spéciales. */
const ORDRE = [0, 1, 2, 4, 5, 3];
/** L'objet de chaque Ball, dans l'ordre où le jeu les compte. */
const BALLS = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 240, 241, 242, 239, 253, 243, 244, 245, 246, 247, 248, 249, 250, 251,
  252,
];

/** Un Pokémon de l'équipe, rangé comme dans une boîte. */
function reduire(brut) {
  const octets = Buffer.alloc(TAILLE);
  brut.copy(octets, 0, 0, CROISSANCE);
  brut.copy(octets, CROISSANCE, EQUIPE.croissance, EQUIPE.croissance + ATTAQUES - CROISSANCE);
  const attaques = [0, 1, 2, 3].reduce(
    (total, i) => total + brut.readUInt16LE(EQUIPE.attaques + 2 * i) * 1024 ** i,
    0,
  );
  octets.writeUIntLE(attaques, ATTAQUES, EFFORT - ATTAQUES);
  brut.copy(octets, EFFORT, EQUIPE.effort, EQUIPE.effort + DIVERS - EFFORT);
  brut.copy(octets, DIVERS, EQUIPE.divers, EQUIPE.divers + TAILLE - DIVERS);
  return octets;
}

function lire(octets) {
  const u16 = (i) => octets.readUInt16LE(i);
  const pid = octets.readUInt32LE(0);
  const attaques = octets.readUIntLE(ATTAQUES, EFFORT - ATTAQUES);
  const genes = octets.readUInt32LE(DIVERS + 4);
  return {
    pid,
    espece: u16(CROISSANCE),
    objet: u16(CROISSANCE + 2),
    experience: octets.readUInt32LE(CROISSANCE + 4),
    ball: BALLS[octets[CROISSANCE + 10]] ?? 0,
    zone: octets[DIVERS + 1],
    niveauRencontre: u16(DIVERS + 2) & 0x7f,
    nature: pid % 25,
    // Le talent caché a son propre bit ; sinon c'est le premier ou le second, selon le pid.
    talent: genes >>> 31 ? 2 : pid & 1,
    eclat: u16(0) ^ u16(2) ^ u16(4) ^ u16(6),
    oeuf: !!((genes >>> 30) & 1),
    attaques: [0, 1, 2, 3].map((i) => ({
      id: Math.floor(attaques / 1024 ** i) % 1024,
      pp: null,
      plus: (octets[CROISSANCE + 8] >> (2 * i)) & 3,
    })),
    effort: ORDRE.map((i) => octets[EFFORT + i]),
    genes: ORDRE.map((i) => (genes >>> (5 * i)) & 31),
  };
}

/** Rien ne dit qu'un Pokémon est intact : on vérifie ce qui peut l'être. */
function valable(octets) {
  const { espece, ball } = lire(octets);
  const [mauvaisOeuf, present] = [octets[19] & 1, octets[19] & 2];
  return espece > 0 && espece < ESPECES && !!present && !mauvaisOeuf && ball > 0;
}

function avecExperience(octets, experience) {
  const autre = Buffer.from(octets);
  autre.writeUInt32LE(experience, CROISSANCE + 4);
  return autre;
}

/** Ses PP, que seule l'équipe garde. */
const ppDe = (brut) => [...brut.subarray(EQUIPE.attaques + 8, EQUIPE.attaques + 12)];

module.exports = { TAILLE, SURNOM, DRESSEUR, ESPECES, reduire, lire, valable, avecExperience, ppDe };
