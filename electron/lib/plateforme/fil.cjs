// Un fil à part pour les demandes faites aux fenêtres : Windows et Linux s'en servent de la même façon.
const { Worker } = require("worker_threads");

/** Les demandes sont faites dans l'ordre. La promesse se tient quand celle-ci est finie. */
function ouvrirFil(fichier) {
  let fil = null;
  let dernierN = 0;
  const attentes = new Map();
  return function demander(quoi, x) {
    if (!fil) {
      fil = new Worker(fichier);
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
  };
}

module.exports = { ouvrirFil };
