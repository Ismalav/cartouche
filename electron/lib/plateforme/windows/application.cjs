// La fenêtre de Cartouche dans Windows : son identité dans la barre des tâches et son plein écran.
const identifier = (app, id) => app.setAppUserModelId(id);

function habiller(fen, { installee, id, icone }) {
  if (installee)
    fen.setAppDetails({
      appId: id,
      appIconPath: process.execPath,
      appIconIndex: 0,
      relaunchCommand: `"${process.execPath}"`,
      relaunchDisplayName: "Cartouche",
    });
  else fen.setAppDetails({ appId: id, appIconPath: icone, appIconIndex: 0 });
}

module.exports = {
  icone: "icone.ico",
  preparer() {},
  identifier,
  habiller,
  options: (pleinEcran) => ({ fullscreen: pleinEcran }),
  estPleinEcran: (fen) => fen.isFullScreen(),
  mettrePleinEcran: (fen, oui) => fen.setFullScreen(oui),
};
