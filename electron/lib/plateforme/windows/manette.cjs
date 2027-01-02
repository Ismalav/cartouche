// Lit les manettes Xbox directement auprès de Windows. Le navigateur, lui, ignore une manette tant que
// son premier appui n'a pas eu lieu dans la page : trop tard si le jeu est déjà devant.
// Valeurs de la documentation de Microsoft : XINPUT_GAMEPAD et « Getting started with XInput ».
const koffi = require("koffi");

/**
 * Masque de Windows pour chaque bouton de la disposition « standard » du navigateur. Les gâchettes (6 et
 * 7) sont lues à part.
 */
const BOUTONS = [
  0x1000, 0x2000, 0x4000, 0x8000, 0x100, 0x200, 0, 0, 0x20, 0x10, 0x40, 0x80, 0x1, 0x2, 0x4, 0x8,
];
const SEUIL_GACHETTE = 30;

/**
 * Traduit un XINPUT_STATE. Chez Windows, le haut du stick est positif ; dans le navigateur, il est
 * négatif.
 */
function traduire(octets) {
  const w = octets.readUInt16LE(4);
  const boutons = BOUTONS.map((m) => (w & m) !== 0);
  boutons[6] = octets[6] > SEUIL_GACHETTE;
  boutons[7] = octets[7] > SEUIL_GACHETTE;
  const axe = (o) => Math.max(-1, octets.readInt16LE(o) / 32767);
  return { boutons, axes: [axe(8), -axe(10), axe(12), -axe(14)] };
}

/**
 * Appelle « dire » avec la manette à chaque changement, ou null quand elle part. « vite » : quelqu'un
 * peut-il s'en servir en ce moment ?
 */
function suivre(dire, vite) {
  let etat;
  try {
    etat = koffi
      .load("xinput1_4.dll")
      .func("uint32_t __stdcall XInputGetState(uint32_t i, _Out_ uint8_t* b)");
  } catch {
    return;
  }
  const octets = Buffer.alloc(16);
  let place = -1;
  let paquet = -1;
  const tour = () => {
    if (place >= 0 && etat(place, octets) !== 0) {
      place = -1;
      dire(null);
    }
    if (place < 0) {
      place = [0, 1, 2, 3].find((i) => etat(i, octets) === 0) ?? -1;
      paquet = -1;
    }
    if (place >= 0 && octets.readUInt32LE(0) !== paquet) {
      paquet = octets.readUInt32LE(0);
      dire(traduire(octets));
    }
    // Chercher une manette absente coûte cher : Microsoft conseille d'espacer.
    setTimeout(tour, place < 0 ? 2000 : vite() ? 8 : 250);
  };
  tour();
}

/** Les manettes qui ne sont pas des Xbox. */
const suivreAutres = (dire, vite) => require("./sdl.cjs").suivre(dire, vite);

module.exports = { suivre, suivreAutres, traduire };
