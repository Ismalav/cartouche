// Les appels à macOS que Cartouche fait pour lui-même, par koffi : rien à compiler.
const koffi = require("koffi");

koffi.load("/System/Library/Frameworks/AppKit.framework/AppKit");
const objc = koffi.load("/usr/lib/libobjc.A.dylib");
const classe = objc.func("void* objc_getClass(const char* nom)");
const selecteur = objc.func("void* sel_registerName(const char* nom)");
const ouvrirReserve = objc.func("void* objc_autoreleasePoolPush()");
const viderReserve = objc.func("void objc_autoreleasePoolPop(void* reserve)");

/** Un message à un objet, selon le genre de sa réponse et de ses paramètres. */
function message(retour, ...parametres) {
  const envoyer = objc.func("objc_msgSend", retour, ["void*", "void*", ...parametres]);
  return (objet, nom, ...valeurs) => envoyer(objet, selecteur(nom), ...valeurs);
}

const objet = message("void*");
const objetAvecNombre = message("void*", "int");
const entier = message("int");
const long = message("ulong");
const avecObjet = message("void", "void*");
const ordonner = message("void", "long", "long");

/** Les objets que macOS prête pendant l'appel sont rendus à la fin. */
const rendreApres =
  (faire) =>
  (...valeurs) => {
    const reserve = ouvrirReserve();
    try {
      return faire(...valeurs);
    } finally {
      viderReserve(reserve);
    }
  };

const DESSOUS = -1;

module.exports = {
  /** Le numéro du programme au premier plan, ou 0. */
  devant: rendreApres(() => {
    const programme = objet(objet(classe("NSWorkspace"), "sharedWorkspace"), "frontmostApplication");
    return programme ? entier(programme, "processIdentifier") : 0;
  }),
  /** Cartouche, devant, laisse la place à ce programme : sans cela, macOS la lui refuse. */
  ceder: rendreApres((pid) => {
    const autre = objetAvecNombre(
      classe("NSRunningApplication"),
      "runningApplicationWithProcessIdentifier:",
      pid,
    );
    if (autre)
      avecObjet(objet(classe("NSApplication"), "sharedApplication"), "yieldActivationToApplication:", autre);
  }),
  /** Place une fenêtre d'Electron juste sous une autre, même d'un autre programme. */
  passerSous: rendreApres((fen, numero) => {
    const vue = koffi.decode(fen.getNativeWindowHandle(), "void*");
    ordonner(objet(vue, "window"), "orderWindow:relativeTo:", DESSOUS, numero);
  }),
  sourisEnfoncee: () => Number(long(classe("NSEvent"), "pressedMouseButtons")) !== 0,
};
