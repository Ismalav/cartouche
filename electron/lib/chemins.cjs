const path = require("path");
const os = require("os");
const { MAC } = require("./plateforme.cjs");

// CARTOUCHE_DATA_DIR sert aux essais, pour ne jamais toucher aux vraies parties.
const donnees = MAC
  ? path.join(os.homedir(), "Library", "Application Support")
  : process.env.LOCALAPPDATA || os.homedir();
const base = process.env.CARTOUCHE_DATA_DIR || path.join(donnees, "Cartouche");

module.exports = {
  base,
  outils: path.join(base, "outils"),
  runs: path.join(base, "runs"),
  copies: path.join(base, "copies"),
  commun: path.join(base, "commun"),
  jeux: path.join(base, "jeux.json"),
};
