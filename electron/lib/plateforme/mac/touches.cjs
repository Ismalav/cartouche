// Les touches dans les numéros de macOS. Cartouche les connaît par leur numéro Qt : un émulateur Qt
// retrouve le même à partir du caractère, quel que soit le clavier du joueur.
const PREMIERE_F = 16777264;
const CARACTERE_F1 = 0xf704;
const CODES_F = [122, 120, 99, 118, 96, 97, 98, 100, 101, 109, 103, 111, 105, 107, 113, 106, 64, 79, 80, 90];
/** F21 à F24 n'ont pas de code sur Mac : leur caractère suffit. */
const SANS_CODE = 0xff;
const MAJ = 0x20002;
const CONTROLE = 0x40001;
const PAVE = 0x200000;
const FONCTION = 0x800000;
const PAVE_ET_FONCTION = PAVE | FONCTION;

const SPECIALES = {
  16777235: { car: 0xf700, code: 126, mod: PAVE_ET_FONCTION },
  16777237: { car: 0xf701, code: 125, mod: PAVE_ET_FONCTION },
  16777234: { car: 0xf702, code: 123, mod: PAVE_ET_FONCTION },
  16777236: { car: 0xf703, code: 124, mod: PAVE_ET_FONCTION },
  16777220: { car: 0x0d, code: 36 },
  16777221: { car: 0x03, code: 76, mod: PAVE },
  16777219: { car: 0x7f, code: 51 },
  16777222: { car: 0xf727, code: 114, mod: FONCTION },
  16777223: { car: 0xf728, code: 117, mod: FONCTION },
  16777232: { car: 0xf729, code: 115, mod: FONCTION },
  16777233: { car: 0xf72b, code: 119, mod: FONCTION },
  16777238: { car: 0xf72c, code: 116, mod: FONCTION },
  16777239: { car: 0xf72d, code: 121, mod: FONCTION },
  32: { car: 0x20, code: 49 },
  // Ces touches sont elles-mêmes des modificateurs.
  16777248: { code: 56, mod: MAJ, maj: true },
  16777249: { code: 59, mod: CONTROLE, maj: true },
};

/**
 * Le numéro sous lequel un émulateur Qt voit arriver une touche sur Mac. macOS range les flèches dans le
 * pavé numérique, et Qt échange Contrôle et Commande. mGBA ne regarde que la touche, melonDS aussi le pavé.
 */
const DU_PAVE = 0x20000000;
const META = 16777250;
const toucheQt = (code) => (code === 16777249 ? META : code);
const numeroQt = (code) => (SPECIALES[code]?.mod & PAVE ? code + DU_PAVE : toucheQt(code));

const F = (n) => PREMIERE_F + n - 1;

/** L'appui à envoyer à l'agent, ou null si cette touche n'existe pas sur Mac. */
function appui(code, bas, mod = 0) {
  const n = code - PREMIERE_F;
  if (n >= 0 && n < 24)
    return { car: CARACTERE_F1 + n, code: CODES_F[n] ?? SANS_CODE, mod: FONCTION | mod, bas };
  const speciale = SPECIALES[code];
  if (speciale?.maj) return { ...speciale, mod: bas ? speciale.mod : 0, bas };
  if (speciale) return { ...speciale, mod: (speciale.mod ?? 0) | mod, bas };
  if (code > 0xffff) return null;
  return { car: String.fromCharCode(code).toLowerCase().charCodeAt(0), code: SANS_CODE, mod, bas };
}

module.exports = { F, MAJ, TOUCHE_MAJ: 16777248, appui, numeroQt, toucheQt };
