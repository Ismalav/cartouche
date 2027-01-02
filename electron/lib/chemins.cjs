const path = require("path");
const { systeme } = require("./plateforme/index.cjs");

// CARTOUCHE_DATA_DIR sert aux essais, pour ne jamais toucher aux vraies parties.
const base = process.env.CARTOUCHE_DATA_DIR || systeme.base();

module.exports = {
  base,
  outils: path.join(base, "outils"),
  runs: path.join(base, "runs"),
  copies: path.join(base, "copies"),
  commun: path.join(base, "commun"),
  jeux: path.join(base, "jeux.json"),
};
