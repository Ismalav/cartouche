// Un Pokémon tel que Wishes of Tomorrow 1.3.3 le range une fois déchiffré : les quatre morceaux d'Émeraude,
// dans l'ordre, avec des champs serrés au bit près.
const DEBUT = 0x20;
const MORCEAU = 12;
const [CROISSANCE, ATTAQUES, EFFORT, DIVERS] = [0, 1, 2, 3].map((i) => DEBUT + i * MORCEAU);

/** L'espèce partage ses deux octets avec le type Téracristal, l'expérience avec la fin du surnom. */
const ESPECE = 0x7ff;
const EXPERIENCE = 0x1fffff;
/** Le jeu donne un shiny sur 256, et note à part ceux qu'il a voulus ou refusés. */
const SEUIL_SHINY = 256;
/** Le jeu range la vitesse avant les deux spéciales. */
const ORDRE = [0, 1, 2, 4, 5, 3];

function lire(clair) {
  const u16 = (i) => clair.readUInt16LE(i);
  const u32 = (i) => clair.readUInt32LE(i);
  const pid = u32(0);
  const genes = u32(DIVERS + 4);
  const inverse = !!(u16(0x1e) & 0x4000);
  const shiny = (u16(0) ^ u16(2) ^ u16(4) ^ u16(6)) < SEUIL_SHINY !== inverse;
  return {
    pid,
    espece: u16(CROISSANCE) & ESPECE,
    objet: u16(CROISSANCE + 2) & 0x3ff,
    experience: u32(CROISSANCE + 4) & EXPERIENCE,
    ball: u16(CROISSANCE + 10) & 0x3f,
    zone: clair[DIVERS + 1],
    niveauRencontre: u16(DIVERS + 2) & 0x7f,
    nature: (pid % 25) ^ (clair[0x12] >> 3),
    talent: (u32(DIVERS + 8) >>> 29) & 3,
    // La machine à talents du jeu peut en donner un autre : son numéro remplace celui de l'espèce.
    talentDonne: u16(EFFORT + 6),
    // Comme un vrai shiny ou non : les autres jeux comparent ce nombre à leur seuil.
    eclat: shiny ? 0 : 0xffff,
    oeuf: !!((genes >>> 30) & 1),
    attaques: [0, 1, 2, 3].map((i) => ({
      id: u16(ATTAQUES + 2 * i) & 0x7ff,
      pp: clair[ATTAQUES + 8 + i] & 0x7f,
      plus: (clair[CROISSANCE + 8] >> (2 * i)) & 3,
    })),
    effort: ORDRE.map((i) => clair[EFFORT + i]),
    genes: ORDRE.map((i) => (genes >>> (5 * i)) & 31),
  };
}

function avecExperience(octets, experience) {
  const autre = Buffer.from(octets);
  const reste = autre.readUInt32LE(CROISSANCE + 4) & ~EXPERIENCE;
  autre.writeUInt32LE((reste | experience) >>> 0, CROISSANCE + 4);
  return autre;
}

module.exports = { ESPECE, SEUIL_SHINY, lire, avecExperience };
