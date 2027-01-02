// Les actions que la page peut demander par leur nom (voir main.cjs).
const { etat } = require("../etat.cjs");

module.exports = {
  etat: () => etat(),
  ...require("./banque.cjs"),
  ...require("./enligne.cjs"),
  ...require("./jeux.cjs"),
  ...require("./lien.cjs"),
  ...require("./partie.cjs"),
  ...require("./prereglages.cjs"),
  ...require("./reglages.cjs"),
  ...require("./runs.cjs"),
  ...require("./themes.cjs"),
};
