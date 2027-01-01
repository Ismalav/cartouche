// Les demandes de Cartouche sur les fenêtres partent d'un autre fil (cadre-fil.cjs).
const path = require("path");
const { Worker } = require("worker_threads");
const koffi = require("koffi");
const { screen } = require("electron");

let fil = null;
let dernierN = 0;
const attentes = new Map();

/** Les demandes sont faites dans l'ordre. La promesse se tient quand celle-ci est finie. */
function demander(quoi, x) {
  if (!fil) {
    fil = new Worker(path.join(__dirname, "cadre-fil.cjs"));
    fil.unref();
    fil.on("message", (numero) => {
      attentes.get(numero)?.();
      attentes.delete(numero);
    });
    fil.on("error", (e) => {
      console.error("Fenêtres :", e.message);
      fil = null;
      for (const f of attentes.values()) f();
      attentes.clear();
    });
  }
  return new Promise((ok) => {
    attentes.set(++dernierN, ok);
    fil.postMessage({ n: dernierN, quoi, ...x });
  });
}

const poignee = (fen) => Number(fen.getNativeWindowHandle().readBigInt64LE());
const adresse = (h) => Number(typeof h === "object" ? koffi.address(h) : h);

/** La zone d'une fenêtre, en pixels de l'écran. */
const surEcran = (fen, zone) => screen.dipToScreenRect(fen, zone);

/** Le clavier revient à la page : le menu de Cartouche s'ouvre par-dessus le jeu. */
const reprendre = (fen) => fen.focus();

module.exports = { adresse, demander, poignee, reprendre, surEcran };
