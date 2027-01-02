// Sous Linux, les fenêtres du jeu entrent dans celle de Cartouche (lib/linux/cadre-fil.cjs).
const path = require("path");
const { screen } = require("electron");
const { ouvrirFil } = require("../fil.cjs");

/** Où est la page, en pixels. Le jeu se place par rapport à elle, pas à l'écran. */
function surEcran(_fen, contenu) {
  const { scaleFactor } = screen.getDisplayMatching(contenu);
  return { x: 0, y: 0, width: contenu.width * scaleFactor, height: contenu.height * scaleFactor };
}

module.exports = {
  adresse: Number,
  demander: ouvrirFil(path.join(__dirname, "..", "..", "linux", "cadre-fil.cjs")),
  poignee: (fen) => fen.getNativeWindowHandle().readUInt32LE(),
  reprendre: (fen) => fen.focus(),
  surEcran,
  /** Le jeu n'a pas de bordure ici. */
  bordures: () => undefined,
  densite: () => 1,
  /** Le jeu est dans la fenêtre de Cartouche : le bureau ne distingue pas les deux. */
  dedans: true,
};
