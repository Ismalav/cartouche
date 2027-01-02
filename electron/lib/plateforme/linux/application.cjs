// La fenêtre de Cartouche sous Linux.
const appimage = require("../../linux/appimage.cjs");

module.exports = {
  icone: "icone.png",
  preparer(app) {
    appimage.assainir();
    // Wayland interdit de placer la fenêtre d'une autre appli : Cartouche passe par X11, ou par XWayland.
    app.commandLine.appendSwitch("ozone-platform", "x11");
  },
  identifier: (app, id) => app.setAppUserModelId(id),
  habiller(fen, { pleinEcran }) {
    fen.setMenuBarVisibility(false);
    // Demandé dès la création, le plein écran se perd : le bureau ne connaît pas encore la fenêtre.
    if (pleinEcran) fen.once("ready-to-show", () => fen.setFullScreen(true));
  },
  options: () => ({ fullscreen: false }),
  estPleinEcran: (fen) => fen.isFullScreen(),
  mettrePleinEcran: (fen, oui) => fen.setFullScreen(oui),
};
