// Accès aux fenêtres Windows.
if (process.platform === "darwin") {
  module.exports = require("./mac/premier-plan.cjs");
  return;
}
const koffi = require("koffi");
const user32 = koffi.load("user32.dll");
const GetForegroundWindow = user32.func("void* __stdcall GetForegroundWindow()");

const GetWindowThreadProcessId = user32.func(
  "uint32_t __stdcall GetWindowThreadProcessId(void* h, _Out_ uint32_t* pid)",
);

function pid() {
  const fenetre = GetForegroundWindow();
  if (!fenetre) return 0;
  const sortiePid = [0];
  GetWindowThreadProcessId(fenetre, sortiePid);
  return sortiePid[0];
}

const GetAsyncKeyState = user32.func("int16_t __stdcall GetAsyncKeyState(int vk)");
const basEnfonce = () => [1, 2].some((b) => GetAsyncKeyState(b) & 0x8000);

koffi.proto("bool __stdcall Rappel(void* h, intptr_t p)");
const EnumWindows = user32.func("bool __stdcall EnumWindows(Rappel* f, intptr_t p)");
const IsWindowVisible = user32.func("bool __stdcall IsWindowVisible(void* h)");
const PostMessageW = user32.func("bool __stdcall PostMessageW(void* h, uint32_t m, uintptr_t w, intptr_t l)");
const MapVirtualKeyW = user32.func("uint32_t __stdcall MapVirtualKeyW(uint32_t c, uint32_t t)");
const GetWindowRect = user32.func("bool __stdcall GetWindowRect(void* h, _Out_ int32_t* r)");
const GetWindowTextW = user32.func("int __stdcall GetWindowTextW(void* h, _Out_ uint8_t* b, int n)");

const titre = (fenetre) => {
  const tampon = Buffer.alloc(512);
  const n = GetWindowTextW(fenetre, tampon, 256);
  return tampon.toString("utf16le", 0, n * 2);
};

const GetWindowLongW = user32.func("int32_t __stdcall GetWindowLongW(void* h, int i)");
/** Une fenêtre ordinaire a une barre de titre ; en plein écran, elle n'en a plus. */
const aBordure = (h) => (GetWindowLongW(h, -16) & 0x00c00000) !== 0;

const GetWindow = user32.func("void* __stdcall GetWindow(void* h, uint32_t lien)");
const MapWindowPoints = user32.func(
  "int __stdcall MapWindowPoints(void* de, void* vers, _Inout_ int32_t* points, uint32_t n)",
);
const PREMIER_ENFANT = 5;

/** Hauteur, en pixels, de ce que le programme affiche au-dessus de l'image du jeu. */
function hauteurAuDessus(fenetre) {
  const image = GetWindow(fenetre, PREMIER_ENFANT);
  if (!image) return 0;
  const coin = [0, 0];
  MapWindowPoints(image, fenetre, coin, 1);
  return coin[1];
}

/** Toutes les fenêtres visibles d'un programme, avec leur titre. */
function toutes(cible) {
  const trouvees = [];
  EnumWindows((fenetre) => {
    const proprietaire = [0];
    GetWindowThreadProcessId(fenetre, proprietaire);
    if (proprietaire[0] === cible && IsWindowVisible(fenetre))
      trouvees.push({ h: fenetre, titre: titre(fenetre) });
    return true;
  }, 0);
  return trouvees;
}

/** La plus grande fenêtre visible d'un programme : celle du jeu. */
function principale(cible) {
  let mieux = null;
  let aire = -1;
  EnumWindows((fenetre) => {
    const proprietaire = [0];
    GetWindowThreadProcessId(fenetre, proprietaire);
    if (proprietaire[0] === cible && IsWindowVisible(fenetre)) {
      const cadre = Buffer.alloc(16);
      GetWindowRect(fenetre, cadre);
      const surface =
        (cadre.readInt32LE(8) - cadre.readInt32LE(0)) * (cadre.readInt32LE(12) - cadre.readInt32LE(4));
      if (surface > aire) {
        aire = surface;
        mieux = fenetre;
      }
    }
    return true;
  }, 0);
  return mieux;
}

/**
 * Envoie une touche à la fenêtre d'un programme précis, sans toucher au clavier. Azahar n'écoute ses
 * raccourcis que s'il est au premier plan.
 */
function touche(cible, vk, fois = 1) {
  const fenetre = principale(cible);
  if (!fenetre) return false;
  const parametre = 1 | (MapVirtualKeyW(vk, 0) << 16);
  for (let i = 0; i < fois; i++) {
    PostMessageW(fenetre, 0x100, vk, parametre);
    PostMessageW(fenetre, 0x101, vk, parametre | 0xc0000000);
  }
  return true;
}

/**
 * Touches dont le code Windows est partagé avec le pavé numérique : sans ce signe, le programme les
 * prend pour celles du pavé.
 */
const ETENDUES = new Set([0x21, 0x22, 0x23, 0x24, 0x25, 0x26, 0x27, 0x28, 0x2d, 0x2e]);

function presser(fenetre, vk, bas) {
  const l = 1 | (MapVirtualKeyW(vk, 0) << 16) | (ETENDUES.has(vk) ? 1 << 24 : 0);
  return PostMessageW(fenetre, bas ? 0x100 : 0x101, vk, bas ? l : l | 0xc0000000);
}

const keybd_event = user32.func(
  "void __stdcall keybd_event(uint8_t vk, uint8_t scan, uint32_t f, uintptr_t x)",
);
const VkKeyScanW = user32.func("int16_t __stdcall VkKeyScanW(uint16_t c)");

/**
 * Un vrai appui avec Maj, comme au clavier. Il va à la fenêtre au premier plan : rien ne part si ce
 * n'est pas celle du jeu.
 */
function avecMaj(cible, vk) {
  if (pid() !== cible) return false;
  for (const [actionner, action] of [
    [0x10, 0],
    [vk, 0],
    [vk, 2],
    [0x10, 2],
  ])
    keybd_event(actionner, MapVirtualKeyW(actionner, 0), action, 0);
  return true;
}

const codeDe = (c) => {
  const v = VkKeyScanW(c);
  return v === -1 ? null : v & 0xff;
};

/** Code Windows d'une touche du clavier, connue par son code Qt. */
const VERS_WINDOWS = {
  16777235: 0x26,
  16777237: 0x28,
  16777234: 0x25,
  16777236: 0x27,
  16777220: 0x0d,
  16777221: 0x0d,
  16777219: 0x08,
  16777248: 0x10,
  16777249: 0x11,
  16777252: 0x14,
  16777222: 0x2d,
  16777223: 0x2e,
  16777232: 0x24,
  16777233: 0x23,
  16777238: 0x21,
  16777239: 0x22,
  32: 0x20,
};

const versWindows = (code) => VERS_WINDOWS[code] ?? codeDe(code >= 65 && code <= 90 ? code + 32 : code);

/**
 * Appuie et relâche ce qu'il faut pour que les touches tenues soient celles du masque. « moi.carte » :
 * le code Windows de chaque bit.
 */
function tenir(fenetre, moi, masque) {
  moi.carte.forEach((vk, i) => {
    const b = (masque >> i) & 1;
    if (vk && b !== ((moi.enfonces >> i) & 1)) presser(fenetre, vk, !!b);
  });
  moi.enfonces = masque;
}

const fermer = (cible) => {
  const h = principale(cible);
  return !!h && fermerFenetre(h);
};

const fermerFenetre = (h) => PostMessageW(h, 0x10, 0, 0);
const F4 = 0x73;
const F17 = 0x80;
const F18 = 0x81;
const F19 = 0x82;
const F20 = 0x83;
const F21 = 0x84;
const F22 = 0x85;
const F23 = 0x86;
const F24 = 0x87;
const F7 = 0x76;

module.exports = {
  basEnfonce,
  aBordure,
  hauteurAuDessus,
  toutes,
  titre,
  presser,
  avecMaj,
  codeDe,
  versWindows,
  tenir,
  fermerFenetre,
  F7,
  pid,
  principale,
  touche,
  fermer,
  F23,
  F24,
  F4,
  F17,
  F18,
  F19,
  F20,
  F21,
  F22,
};
