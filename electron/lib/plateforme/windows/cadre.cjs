// Les demandes de Cartouche sur les fenêtres partent d'un autre fil (cadre-fil.cjs).
const path = require("path");
const koffi = require("koffi");
const { screen } = require("electron");
const { bordures } = require("./bordures.cjs");
const { ouvrirFil } = require("../fil.cjs");

const poignee = (fen) => Number(fen.getNativeWindowHandle().readBigInt64LE());
const adresse = (h) => Number(typeof h === "object" ? koffi.address(h) : h);

/** La zone d'une fenêtre, en pixels de l'écran. */
const surEcran = (fen, zone) => screen.dipToScreenRect(fen, zone);

/** Le clavier revient à la page : le menu de Cartouche s'ouvre par-dessus le jeu. */
const reprendre = (fen) => fen.focus();

module.exports = {
  adresse,
  demander: ouvrirFil(path.join(__dirname, "cadre-fil.cjs")),
  poignee,
  reprendre,
  surEcran,
  /** Les bordures qu'un émulateur croit avoir en plein écran. */
  bordures: (fen) => bordures(poignee(fen)),
  /** Ce que vaut une unité de « surEcran » en pixels de l'image. */
  densite: () => 1,
  /** Le jeu reste une fenêtre à part : Windows dit lui-même qui est au premier plan. */
  dedans: false,
};
