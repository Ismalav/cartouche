// Décodage des sons des consoles, et mise au format WAV pour la page.
const borner = (valeur) => Math.max(-32768, Math.min(32767, valeur));

/** Les échantillons, tous ramenés à 16 bits, deviennent un fichier WAV mono. */
function wav(echantillons, frequence) {
  const taille = echantillons.length * 2;
  const sortie = Buffer.alloc(44 + taille);
  sortie.write("RIFF", 0);
  sortie.writeUInt32LE(36 + taille, 4);
  sortie.write("WAVEfmt ", 8);
  sortie.writeUInt32LE(16, 16);
  sortie.writeUInt16LE(1, 20);
  sortie.writeUInt16LE(1, 22);
  sortie.writeUInt32LE(frequence, 24);
  sortie.writeUInt32LE(frequence * 2, 28);
  sortie.writeUInt16LE(2, 32);
  sortie.writeUInt16LE(16, 34);
  sortie.write("data", 36);
  sortie.writeUInt32LE(taille, 40);
  echantillons.forEach((valeur, i) => sortie.writeInt16LE(borner(Math.round(valeur)), 44 + 2 * i));
  return sortie;
}

const pcm8 = (octets) => Array.from(octets, (octet) => ((octet << 24) >> 24) << 8);
const pcm16 = (octets) => Array.from({ length: octets.length >> 1 }, (_, i) => octets.readInt16LE(2 * i));

/* ---- GBA : différences sur 4 bits, par blocs de 64 échantillons ---- */
const ECARTS_GBA = [0, 1, 4, 9, 16, 25, 36, 49, -64, -49, -36, -25, -16, -9, -4, -1];
const BLOC_GBA = 33;

function differencesGba(octets, nombre) {
  const sortie = [];
  for (let debut = 0; sortie.length < nombre && debut + BLOC_GBA <= octets.length; debut += BLOC_GBA) {
    let valeur = octets.readInt8(debut);
    sortie.push(valeur);
    // Le premier demi-octet du bloc ne sert pas.
    for (let demi = 1; demi < 64; demi++) {
      const octet = octets[debut + 1 + (demi >> 1)];
      valeur = ((valeur + ECARTS_GBA[demi & 1 ? octet & 15 : octet >> 4]) << 24) >> 24;
      sortie.push(valeur);
    }
  }
  return sortie.slice(0, nombre).map((v) => v << 8);
}

/* ---- DS : IMA-ADPCM ---- */
const PAS_INDICE = [-1, -1, -1, -1, 2, 4, 6, 8];
const PAS_IMA = [
  7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97,
  107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724,
  796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026,
  4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500,
  20350, 22385, 24623, 27086, 29794, 32767,
];

function ima(octets) {
  let valeur = octets.readInt16LE(0);
  let indice = Math.min(88, octets.readUInt16LE(2));
  const sortie = [valeur];
  for (let demi = 0; demi < (octets.length - 4) * 2; demi++) {
    const octet = octets[4 + (demi >> 1)];
    const code = demi & 1 ? octet >> 4 : octet & 15;
    const pas = PAS_IMA[indice];
    const ecart = (pas >> 3) + (code & 1 ? pas >> 2 : 0) + (code & 2 ? pas >> 1 : 0) + (code & 4 ? pas : 0);
    valeur = borner(code & 8 ? valeur - ecart : valeur + ecart);
    indice = Math.max(0, Math.min(88, indice + PAS_INDICE[code & 7]));
    sortie.push(valeur);
  }
  return sortie;
}

/* ---- 3DS : DSP-ADPCM, 14 échantillons dans 8 octets ---- */
const TRAME = 8;

/** « coefficients » : huit paires, choisies trame par trame. */
function dsp(octets, coefficients, nombre) {
  const sortie = [];
  let avant = 0;
  let encoreAvant = 0;
  for (let trame = 0; sortie.length < nombre && trame + TRAME <= octets.length; trame += TRAME) {
    const echelle = 1 << (octets[trame] & 15);
    const paire = (octets[trame] >> 4) & 7;
    for (let demi = 2; demi < TRAME * 2; demi++) {
      const octet = octets[trame + (demi >> 1)];
      const code = demi & 1 ? octet & 15 : octet >> 4;
      const signe = code > 7 ? code - 16 : code;
      const prevu = coefficients[2 * paire] * avant + coefficients[2 * paire + 1] * encoreAvant;
      const valeur = borner((signe * echelle * 2048 + 1024 + prevu) >> 11);
      encoreAvant = avant;
      avant = valeur;
      sortie.push(valeur);
    }
  }
  return sortie.slice(0, nombre);
}

module.exports = { wav, pcm8, pcm16, differencesGba, ima, dsp };
