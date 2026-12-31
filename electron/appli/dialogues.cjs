// Les fenêtres de Windows où le joueur choisit un fichier ou un dossier.
const { dialog } = require("electron");
const commun = require("./commun.cjs");

async function demanderChemins(options) {
  const { canceled, filePaths } = await dialog.showOpenDialog(commun.fen, options);
  return canceled ? [] : filePaths;
}

/** Null si le joueur annule. */
const demanderChemin = async (options) => (await demanderChemins(options))[0] ?? null;

module.exports = { demanderChemin, demanderChemins };
