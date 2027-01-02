// Un Pokémon tel que SoulGold 1.2.1 le range, en mémoire comme dans la sauvegarde : 68 octets, sans
// chiffrement ni somme de contrôle, et des champs serrés au bit près.
const TAILLE = 68;
const SURNOM = { debut: 8, longueur: 12 };
const DRESSEUR = { debut: 22, longueur: 7 };
/** Le jeu donne un shiny sur 256, et note à part ceux qu'il a voulus ou refusés. */
const SEUIL_SHINY = 256;
/** La dernière espèce du jeu, plus un. */
const ESPECES = 1578;

const BITS = {
  espece: [32, 0, 11],
  objet: [32, 16, 10],
  ball: [32, 26, 6],
  experience: [36, 0, 24],
  plus: [36, 24, 8],
  lieu: [40, 16, 8],
  niveauRencontre: [40, 24, 7],
  lieuBas: [48, 22, 1],
  lieuMilieu: [48, 23, 5],
  lieuHaut: [48, 28, 1],
  talent: [48, 29, 2],
  oeuf: [48, 31, 1],
  // Le jeu refuse de charger une sauvegarde où l'un de ces bits est pris.
  libresEffort: [60, 22, 10],
  libresGenes: [64, 30, 2],
};
const ATTAQUES = [
  [44, 0, 11],
  [44, 16, 11],
  [48, 0, 11],
  [48, 11, 11],
];
/** Le jeu range la vitesse avant les deux spéciales. */
const ORDRE = [0, 1, 2, 4, 5, 3];

function lire(octets) {
  const champ = ([mot, bit, longueur]) => (octets.readUInt32LE(mot) >>> bit) & (2 ** longueur - 1);
  const lu = Object.fromEntries(Object.entries(BITS).map(([nom, place]) => [nom, champ(place)]));
  const pid = octets.readUInt32LE(0);
  const u16 = (i) => octets.readUInt16LE(i);
  const inverse = !!(octets[31] & 0x40);
  const shiny = (u16(0) ^ u16(2) ^ u16(4) ^ u16(6)) < SEUIL_SHINY !== inverse;
  return {
    ...lu,
    pid,
    zone: lu.lieu | (lu.lieuBas << 8) | (lu.lieuMilieu << 9) | (lu.lieuHaut << 14),
    nature: (pid % 25) ^ (octets[20] >> 3),
    // Comme un vrai shiny ou non : les autres jeux comparent ce nombre à leur seuil.
    eclat: shiny ? 0 : 0xffff,
    oeuf: !!lu.oeuf,
    attaques: ATTAQUES.map((place, i) => ({
      id: champ(place),
      pp: champ([52, 7 * i, 7]),
      plus: (lu.plus >> (2 * i)) & 3,
    })),
    effort: ORDRE.map((i) => octets[56 + i]),
    genes: ORDRE.map((i) => champ([64, 5 * i, 5])),
  };
}

/** Rien ne dit qu'un Pokémon est intact : on vérifie ce qui peut l'être. */
function valable(octets) {
  const { espece, libresEffort, libresGenes } = lire(octets);
  const [mauvaisOeuf, present] = [octets[21] & 1, octets[21] & 2];
  const libre = octets[21] & 0x80;
  return (
    espece > 0 && espece < ESPECES && !!present && !mauvaisOeuf && !libre && !libresEffort && !libresGenes
  );
}

function avecExperience(octets, experience) {
  const autre = Buffer.from(octets);
  autre.writeUIntLE(experience, 36, 3);
  return autre;
}

module.exports = { TAILLE, SURNOM, DRESSEUR, SEUIL_SHINY, lire, valable, avecExperience };
