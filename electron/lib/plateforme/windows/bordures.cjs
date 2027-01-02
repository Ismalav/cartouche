// Les bordures que Windows donnerait à une fenêtre ordinaire.
const koffi = require("koffi");
const user32 = koffi.load("user32.dll");
const GetDpiForWindow = user32.func("uint32_t __stdcall GetDpiForWindow(intptr_t h)");
koffi.struct("RECT_BORDURES", { gauche: "int", haut: "int", droite: "int", bas: "int" });
const AdjustWindowRectExForDpi = user32.func(
  "bool __stdcall AdjustWindowRectExForDpi(_Inout_ RECT_BORDURES* r, uint32_t style, bool menu, uint32_t etendu, uint32_t ppp)",
);
const FENETRE_ORDINAIRE = 0x00cf0000;

/** À gauche, en haut, puis au total, sur l'écran de cette fenêtre. */
function bordures(fenetre) {
  const r = { gauche: 0, haut: 0, droite: 0, bas: 0 };
  AdjustWindowRectExForDpi(r, FENETRE_ORDINAIRE, false, 0, GetDpiForWindow(fenetre));
  return { gauche: -r.gauche, haut: -r.haut, l: r.droite - r.gauche, h: r.bas - r.haut };
}

module.exports = { bordures };
