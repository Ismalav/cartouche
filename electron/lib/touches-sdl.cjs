// Le numéro SDL d'une touche, à partir de son code Windows. SDL compte les touches par leur place sur un
// clavier américain : un A français y est un Q.
const koffi = require("koffi");

/** FullDex, seul à s'en servir, n'est lancé que sous Windows. */
const MapVirtualKeyW =
  process.platform === "win32" &&
  koffi.load("user32.dll").func("uint32_t __stdcall MapVirtualKeyW(uint32_t c, uint32_t t)");

/** Par rangée du clavier : la place de la première touche, puis les numéros SDL qui se suivent. */
const RANGEES = [
  [0x02, [30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 45, 46, 42, 43]],
  [0x10, [20, 26, 8, 21, 23, 28, 24, 12, 18, 19, 47, 48, 40, 224]],
  [0x1e, [4, 22, 7, 9, 10, 11, 13, 14, 15, 51, 52, 53, 225, 49]],
  [0x2c, [29, 27, 6, 25, 5, 17, 16, 54, 55, 56, 229]],
  [0x38, [226, 44, 57]],
  [0x56, [100]],
];
const PAR_PLACE = new Map(RANGEES.flatMap(([debut, numeros]) => numeros.map((n, i) => [debut + i, n])));

/** Flèches et bloc de six touches : leur place est partagée avec le pavé numérique. */
const PAR_CODE = new Map([
  [0x21, 75],
  [0x22, 78],
  [0x23, 77],
  [0x24, 74],
  [0x25, 80],
  [0x26, 82],
  [0x27, 79],
  [0x28, 81],
  [0x2d, 73],
  [0x2e, 76],
]);
const F13 = 0x7c;
const F24 = 0x87;
const F13_SDL = 104;

const versSdl = (vk) =>
  vk >= F13 && vk <= F24
    ? F13_SDL + vk - F13
    : (PAR_CODE.get(vk) ?? PAR_PLACE.get(MapVirtualKeyW(vk, 0)) ?? 0);

module.exports = { versSdl };
