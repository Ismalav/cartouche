// La fenêtre de Cartouche sur Mac. Le plein écran habituel de macOS lui donnerait un espace à part, où
// les fenêtres d'un émulateur n'entrent pas : on prend le plein écran « simple », sans changer d'espace.
const { app } = require("electron");

/**
 * En plein écran simple, la fenêtre n'a plus de bouton de fermeture, et macOS ignore alors close() et
 * Cmd + Q. On ferme par la page, qui ne prévient pas la fenêtre : on lui demande donc son accord avant,
 * car une partie en cours le refuse.
 */
function rendreFermable(fen) {
  const fermer = fen.close.bind(fen);
  fen.close = () => {
    if (!fen.isSimpleFullScreen()) return fermer();
    const demande = new Event("close", { cancelable: true });
    fen.emit("close", demande);
    if (!demande.defaultPrevented) fen.webContents.close();
  };
  app.on("before-quit", (evenement) => {
    if (fen.isDestroyed() || !fen.isSimpleFullScreen()) return;
    evenement.preventDefault();
    fen.close(); // sans fenêtre, Cartouche se quitte
  });
}

module.exports = {
  icone: "icone.ico",
  preparer() {},
  identifier() {},
  // Ensuite, le bouton vert agrandit la fenêtre au lieu d'ouvrir un espace. Demandé dès la création, ce
  // réglage empêcherait de démarrer en plein écran.
  habiller(fen) {
    fen.setFullScreenable(false);
    rendreFermable(fen);
  },
  options: (pleinEcran) => ({ simpleFullscreen: true, fullscreen: pleinEcran }),
  estPleinEcran: (fen) => fen.isSimpleFullScreen(),
  mettrePleinEcran: (fen, oui) => fen.setSimpleFullScreen(oui),
};
