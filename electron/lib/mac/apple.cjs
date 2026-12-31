// Les fonctions de macOS dont Cartouche a besoin, sans rien compiler : accès par l'accessibilité (AX),
// touches (CGEvent) et programmes ouverts (AppKit).
const koffi = require("koffi");
const cadre = (nom) => koffi.load(`/System/Library/Frameworks/${nom}.framework/${nom}`);
const CF = cadre("CoreFoundation");
const AS = cadre("ApplicationServices");
const carbon = cadre("Carbon");
cadre("AppKit");
const objc = koffi.load("/usr/lib/libobjc.A.dylib");

const CFRelease = CF.func("void CFRelease(void* x)");
const CFRetain = CF.func("void* CFRetain(void* x)");
const CFEqual = CF.func("bool CFEqual(void* a, void* b)");
const CFArrayGetCount = CF.func("long CFArrayGetCount(void* l)");
const CFArrayGetValueAtIndex = CF.func("void* CFArrayGetValueAtIndex(void* l, long i)");
const CFStringCreate = CF.func("void* CFStringCreateWithCString(void* a, const char* s, uint32_t e)");
const CFStringGetCString = CF.func("bool CFStringGetCString(void* s, _Out_ uint8_t* b, long n, uint32_t e)");
const CFDataGetBytePtr = CF.func("void* CFDataGetBytePtr(void* d)");
const CFBooleanTrue = koffi.decode(CF.symbol("kCFBooleanTrue", "void*"), "void*");
const UTF8 = 0x08000100;

/** Un texte de macOS gardé pour toute la vie du programme. */
const textes = new Map();
const cf = (s) => {
  if (!textes.has(s)) textes.set(s, CFStringCreate(null, s, UTF8));
  return textes.get(s);
};

/* ---- Accessibilité : titre, place et premier plan des fenêtres d'un autre programme. ---- */
const AXCreer = AS.func("void* AXUIElementCreateApplication(int pid)");
const AXLire = AS.func("int AXUIElementCopyAttributeValue(void* e, void* nom, _Out_ void** v)");
const AXEcrire = AS.func("int AXUIElementSetAttributeValue(void* e, void* nom, void* v)");
const AXAgir = AS.func("int AXUIElementPerformAction(void* e, void* nom)");
const AXDelai = AS.func("int AXUIElementSetMessagingTimeout(void* e, float s)");
const AXValueCreate = AS.func("void* AXValueCreate(uint32_t genre, void* v)");
const AXValueGetValue = AS.func("bool AXValueGetValue(void* v, uint32_t genre, _Out_ uint8_t* b)");
const POINT = 1;
const TAILLE = 2;

/** Lit un attribut, le donne à « faire », puis rend la mémoire. Null si le programme ne répond pas. */
function lire(element, nom, faire) {
  const recu = [null];
  if (AXLire(element, cf(nom), recu) !== 0 || !recu[0]) return null;
  try {
    return faire(recu[0]);
  } finally {
    CFRelease(recu[0]);
  }
}

const texte = (element, nom) =>
  lire(element, nom, (s) => {
    const octets = Buffer.alloc(1024);
    return CFStringGetCString(s, octets, octets.length, UTF8)
      ? octets.toString("utf8", 0, octets.indexOf(0))
      : null;
  });

const paire = (element, nom, genre) =>
  lire(element, nom, (v) => {
    const octets = Buffer.alloc(16);
    return AXValueGetValue(v, genre, octets) ? [octets.readDoubleLE(0), octets.readDoubleLE(8)] : null;
  });

function ecrirePaire(element, nom, genre, a, b) {
  const octets = Buffer.alloc(16);
  octets.writeDoubleLE(a, 0);
  octets.writeDoubleLE(b, 8);
  const v = AXValueCreate(genre, octets);
  try {
    return AXEcrire(element, cf(nom), v) === 0;
  } finally {
    CFRelease(v);
  }
}

const programmes = new Map(); // pid → { element, fenetres: [{ pid, element }] }

/**
 * Les fenêtres d'un programme. Une même fenêtre rend toujours le même objet : le reste de Cartouche les
 * compare.
 */
function fenetresDe(pid) {
  let p = programmes.get(pid);
  if (!p) {
    p = { element: AXCreer(pid), fenetres: [] };
    // Un émulateur occupé à charger ne doit pas figer Cartouche.
    AXDelai(p.element, 0.25);
    programmes.set(pid, p);
  }
  const vues = lire(p.element, "AXWindows", (liste) =>
    Array.from({ length: CFArrayGetCount(liste) }, (_, i) => {
      const element = CFArrayGetValueAtIndex(liste, i);
      const connue = p.fenetres.find((f) => CFEqual(f.element, element));
      if (connue) return connue;
      const nouvelle = { pid, element: CFRetain(element) };
      AXDelai(nouvelle.element, 0.25);
      p.fenetres.push(nouvelle);
      return nouvelle;
    }),
  );
  return vues ?? [];
}

/**
 * À la fin d'une partie. Quelques octets restent pris exprès : une touche encore en attente peut viser une
 * fenêtre fermée, ce que macOS refuse sans dommage tant que l'objet existe.
 */
const oublier = (pid) => programmes.delete(pid);

const titre = (f) => texte(f.element, "AXTitle") ?? "";
const place = (f) => {
  const xy = paire(f.element, "AXPosition", POINT);
  const lh = paire(f.element, "AXSize", TAILLE);
  return xy && lh && { x: xy[0], y: xy[1], l: lh[0], h: lh[1] };
};

/** La taille, puis la place, puis la taille : macOS réduit une fenêtre qui dépasse de l'écran. */
function placer(f, { x, y, l, h }) {
  ecrirePaire(f.element, "AXSize", TAILLE, l, h);
  ecrirePaire(f.element, "AXPosition", POINT, x, y);
  return ecrirePaire(f.element, "AXSize", TAILLE, l, h);
}

function devant(f) {
  const p = programmes.get(f.pid);
  AXAgir(f.element, cf("AXRaise"));
  if (p) AXEcrire(p.element, cf("AXFrontmost"), CFBooleanTrue);
}

/* ---- Programmes ouverts ---- */
const classe = objc.func("void* objc_getClass(const char* nom)");
const selecteur = objc.func("void* sel_registerName(const char* nom)");
const envoyer = objc.func("objc_msgSend", "void*", ["void*", "void*"]);
const envoyerEntier = objc.func("objc_msgSend", "void*", ["void*", "void*", "int"]);
const recevoirEntier = objc.func("objc_msgSend", "int", ["void*", "void*"]);
const recevoirOui = objc.func("objc_msgSend", "bool", ["void*", "void*"]);

function auPremierPlan() {
  const bureau = envoyer(classe("NSWorkspace"), selecteur("sharedWorkspace"));
  const appli = bureau && envoyer(bureau, selecteur("frontmostApplication"));
  return appli ? recevoirEntier(appli, selecteur("processIdentifier")) : 0;
}

/** Comme « Quitter » dans le menu du programme : il enregistre avant de se fermer. */
function quitter(pid) {
  const appli = envoyerEntier(
    classe("NSRunningApplication"),
    selecteur("runningApplicationWithProcessIdentifier:"),
    pid,
  );
  return !!appli && recevoirOui(appli, selecteur("terminate"));
}

/* ---- Clavier et souris ---- */
const CGEventCreateKeyboardEvent = AS.func("void* CGEventCreateKeyboardEvent(void* s, uint16_t c, bool bas)");
const CGEventSetFlags = AS.func("void CGEventSetFlags(void* e, uint64_t f)");
const CGEventPostToPid = AS.func("void CGEventPostToPid(int pid, void* e)");
const CGEventSourceButtonState = AS.func("bool CGEventSourceButtonState(int etat, uint32_t bouton)");

function envoyerTouche(pid, code, bas, drapeaux) {
  const e = CGEventCreateKeyboardEvent(null, code, bas);
  if (!e) return false;
  CGEventSetFlags(e, drapeaux);
  CGEventPostToPid(pid, e);
  CFRelease(e);
  return true;
}

const TISCopyCurrentKeyboardLayoutInputSource = carbon.func(
  "void* TISCopyCurrentKeyboardLayoutInputSource()",
);
const TISGetInputSourceProperty = carbon.func("void* TISGetInputSourceProperty(void* s, void* nom)");
const LMGetKbdType = carbon.func("uint8_t LMGetKbdType()");
const UCKeyTranslate = carbon.func(
  "int UCKeyTranslate(void* d, uint16_t c, uint16_t action, uint32_t modif, uint32_t clavier, uint32_t o, _Inout_ uint32_t* mort, unsigned long max, _Out_ unsigned long* n, _Out_ uint8_t* texte)",
);
const kTISPropertyUnicodeKeyLayoutData = koffi.decode(
  carbon.symbol("kTISPropertyUnicodeKeyLayoutData", "void*"),
  "void*",
);

/** Le caractère de chaque touche du clavier branché : un AZERTY n'a pas le A au même endroit. */
function disposition() {
  const touches = new Map();
  const source = TISCopyCurrentKeyboardLayoutInputSource();
  if (!source) return touches;
  try {
    const donnees = TISGetInputSourceProperty(source, kTISPropertyUnicodeKeyLayoutData);
    if (!donnees) return touches;
    const plan = CFDataGetBytePtr(donnees);
    for (let code = 0; code < 0x34; code++) {
      const octets = Buffer.alloc(8);
      const n = [0];
      if (UCKeyTranslate(plan, code, 3, 0, LMGetKbdType(), 1, [0], 4, n, octets) !== 0) continue;
      if (Number(n[0]) !== 1) continue;
      const c = octets.readUInt16LE(0);
      if (c > 32 && !touches.has(c)) touches.set(c, code);
    }
  } finally {
    CFRelease(source);
  }
  return touches;
}

module.exports = {
  fenetresDe,
  oublier,
  titre,
  place,
  placer,
  devant,
  auPremierPlan,
  quitter,
  envoyerTouche,
  sourisEnfoncee: () => [0, 1].some((b) => CGEventSourceButtonState(0, b)),
  disposition,
};
