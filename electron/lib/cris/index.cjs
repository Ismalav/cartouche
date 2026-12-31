// Le cri d'un Pokémon, lu dans un jeu du joueur. Rien n'est livré avec l'appli.
const { consoleDe } = require("../familles.cjs");

const LECTEURS = {
  gba: () => require("./gba.cjs"),
  ds: () => require("./ds.cjs"),
  "3ds": () => require("./3ds.cjs"),
};
/** Un seul jeu DS ou GBA reste en mémoire : sa ROM y est entière. */
let ouvert = { cle: null, lire: null };

function lecteurDe({ cle, chemin, famille }) {
  if (ouvert.cle !== cle) {
    const lire = LECTEURS[consoleDe(famille)]().ouvrir(chemin, famille);
    ouvert = { cle, lire };
  }
  return ouvert.lire;
}

/** « jeux » : du plus voulu au moins voulu. Rend un fichier WAV, ou null si aucun ne connaît ce Pokémon. */
function cri(jeux, espece) {
  for (const jeu of jeux) {
    try {
      const son = lecteurDe(jeu)?.(espece);
      if (son) return son;
    } catch (erreur) {
      console.error("Cri :", jeu.cle, erreur.message);
    }
  }
  return null;
}

const oublier = () => {
  ouvert = { cle: null, lire: null };
};

module.exports = { cri, oublier };
