// Regarde un programme lancé par Cartouche : mémoire et image de sa fenêtre. melonDS n'a
// pas d'interface de pilotage, contrairement à Azahar.
const koffi = require("koffi");
const kernel32 = koffi.load("kernel32.dll");
const user32 = koffi.load("user32.dll");
const gdi32 = koffi.load("gdi32.dll");
const OpenProcess = kernel32.func("void* __stdcall OpenProcess(uint32_t droits, bool h, uint32_t pid)");
const CloseHandle = kernel32.func("bool __stdcall CloseHandle(void* h)");

const ReadProcessMemory = kernel32.func(
  "bool __stdcall ReadProcessMemory(void* p, uintptr_t a, _Out_ uint8_t* b, uintptr_t n, _Out_ uintptr_t* lu)",
);

const WriteProcessMemory = kernel32.func(
  "bool __stdcall WriteProcessMemory(void* p, uintptr_t a, const uint8_t* b, uintptr_t n, _Out_ uintptr_t* ecrits)",
);

const INFO = koffi.struct("INFO_MEMOIRE", {
  base: "uintptr_t",
  alloc: "uintptr_t",
  protAlloc: "uint32_t",
  part: "uint32_t",
  taille: "uintptr_t",
  etat: "uint32_t",
  prot: "uint32_t",
  genre: "uint32_t",
  _: "uint32_t",
});

const VirtualQueryEx = kernel32.func(
  "uintptr_t __stdcall VirtualQueryEx(void* p, uintptr_t a, _Out_ INFO_MEMOIRE* i, uintptr_t n)",
);

const PrintWindow = user32.func("bool __stdcall PrintWindow(void* h, void* dc, uint32_t f)");
const GetClientRect = user32.func("bool __stdcall GetClientRect(void* h, _Out_ int32_t* r)");
const GetDC = user32.func("void* __stdcall GetDC(void* h)");
const ReleaseDC = user32.func("int __stdcall ReleaseDC(void* h, void* dc)");
const CreateCompatibleDC = gdi32.func("void* __stdcall CreateCompatibleDC(void* dc)");
const CreateCompatibleBitmap = gdi32.func("void* __stdcall CreateCompatibleBitmap(void* dc, int l, int h)");
const SelectObject = gdi32.func("void* __stdcall SelectObject(void* dc, void* o)");
const DeleteObject = gdi32.func("bool __stdcall DeleteObject(void* o)");
const DeleteDC = gdi32.func("bool __stdcall DeleteDC(void* dc)");

const GetDIBits = gdi32.func(
  "int __stdcall GetDIBits(void* dc, void* bmp, uint32_t debut, uint32_t n, _Out_ uint8_t* b, _Inout_ uint8_t* info, uint32_t mode)",
);

const DROITS = 0x8 | 0x10 | 0x20 | 0x400;
const PRISE = 0x1000;
const LISIBLE = 0x04;

function ouvrir(pid) {
  const processus = OpenProcess(DROITS, false, pid);
  if (!processus) throw new Error("Programme illisible");
  return processus;
}

function lire(processus, adresse, taille) {
  const b = Buffer.alloc(taille);
  return ReadProcessMemory(processus, adresse, b, taille, [0]) ? b : null;
}

const ecrire = (processus, adresse, octets) =>
  WriteProcessMemory(processus, adresse, octets, octets.length, [0]);

/** Zones de mémoire accessibles d'au moins « mini » octets. */
function* zones(processus, mini) {
  const i = {};
  let adresse = 0;
  while (VirtualQueryEx(processus, adresse, i, koffi.sizeof(INFO))) {
    const base = Number(i.base);
    const t = Number(i.taille);
    if (i.etat === PRISE && i.prot === LISIBLE && t >= mini) yield { base, taille: t };
    const suite = base + t;
    if (suite <= adresse) return;
    adresse = suite;
  }
}

/** Image d'une fenêtre, même en partie recouverte : { l, h, px } en BVRA. */
function photographier(fenetre) {
  const cadre = [0, 0, 0, 0];
  if (!fenetre || !GetClientRect(fenetre, cadre)) return null;
  const [, , largeur, hauteur] = cadre;
  if (!largeur || !hauteur) return null;
  const ecran = GetDC(fenetre);
  const contexte = CreateCompatibleDC(ecran);
  const bmp = CreateCompatibleBitmap(ecran, largeur, hauteur);
  const avant = SelectObject(contexte, bmp);
  try {
    if (!PrintWindow(fenetre, contexte, 3)) return null; // surface client, composition de Windows comprise
    SelectObject(contexte, avant);
    const info = Buffer.alloc(44);
    const pixels = Buffer.alloc(largeur * hauteur * 4);
    info.writeUInt32LE(40, 0);
    info.writeInt32LE(largeur, 4);
    info.writeInt32LE(-hauteur, 8);
    info.writeUInt16LE(1, 12);
    info.writeUInt16LE(32, 14);
    if (!GetDIBits(contexte, bmp, 0, hauteur, pixels, info, 0)) return null;
    for (let i = 3; i < pixels.length; i += 4) pixels[i] = 255;
    return { l: largeur, h: hauteur, px: pixels };
  } finally {
    DeleteObject(bmp);
    DeleteDC(contexte);
    ReleaseDC(fenetre, ecran);
  }
}

module.exports = { ouvrir, fermer: CloseHandle, lire, ecrire, zones, photographier };
