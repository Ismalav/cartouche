// Les touches du clavier, telles que macOS les numérote (Carbon, HIToolbox/Events.h). Sans appel au
// système : les tests le lisent partout.
// Le reste de Cartouche garde les codes Windows pour F1 à F24. Une autre touche porte la marque TOUCHE :
// la touche 0 existe (le A d'un QWERTY).
const TOUCHE = 0x10000;
const MAJ = 0x20000;

const F = [
  0x7a, 0x78, 0x63, 0x76, 0x60, 0x61, 0x62, 0x64, 0x65, 0x6d, 0x67, 0x6f, 0x69, 0x6b, 0x71, 0x6a, 0x40, 0x4f,
  0x50, 0x5a,
];

/** macOS s'arrête à F20 : F21 à F24 deviennent Maj + F17 à F20 (voir GARDES dans qtconfig.cjs). */
function traduire(code) {
  if (code & TOUCHE) return { code: code & 0xffff, maj: !!(code & MAJ), fonction: false };
  const n = code - 0x70;
  if (!(n >= 0 && n < 24)) return null;
  return { code: F[n < 20 ? n : n - 4], maj: n >= 20, fonction: true };
}

/** Touches connues par leur code Qt. */
const SPECIALES = {
  16777235: 0x7e,
  16777237: 0x7d,
  16777234: 0x7b,
  16777236: 0x7c,
  16777220: 0x24,
  16777221: 0x4c,
  16777219: 0x33,
  16777248: 0x38,
  16777249: 0x3b,
  16777252: 0x39,
  16777222: 0x72,
  16777223: 0x75,
  16777232: 0x73,
  16777233: 0x77,
  16777238: 0x74,
  16777239: 0x79,
  32: 0x31,
};

/** « disposition » : caractère → touche, pour le clavier branché. */
function depuisQt(code, disposition) {
  const touche =
    SPECIALES[code] ??
    disposition.get(code) ??
    disposition.get(String.fromCharCode(code).toLowerCase().charCodeAt(0));
  return touche === undefined ? null : touche | TOUCHE;
}

const DRAPEAU_MAJ = 0x20000;
const DRAPEAU_FN = 0x800000;
const drapeaux = ({ maj, fonction }) => (maj ? DRAPEAU_MAJ : 0) | (fonction ? DRAPEAU_FN : 0);

module.exports = { traduire, depuisQt, drapeaux };
