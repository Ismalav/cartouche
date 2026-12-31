const path = require("path");
const { app, BrowserWindow, screen } = require("electron");
const cadre = require("../lib/cadre.cjs");
const session = require("../lib/session.cjs");
const commun = require("./commun.cjs");
const { verifierDossier } = require("./dossier.cjs");
const { reglesDe } = require("./defi.cjs");
const { dire, direEnJeu, fermerPastille } = require("./messages.cjs");
const { enregistrer, reglages } = require("./reglages.cjs");
const { basculerPleinEcran, enPleinEcran } = require("./changements.cjs");
const { basEnfonce } = require("../lib/premier-plan.cjs");
const { attendre } = require("../lib/util.cjs");
const { MAC } = require("../lib/plateforme.cjs");

const ICONE = path.join(__dirname, "..", "icone.ico");
/**
 * Windows retient une icône par identifiant : la version de développement a le sien, sinon le logo
 * d'Electron reste dans la barre des tâches.
 */
const ID = app.isPackaged ? "Ismalav.Cartouche.Console" : "Ismalav.Cartouche.Dev";

/** La dernière place de la fenêtre, si elle est encore sur un écran branché. */
function placeGardee() {
  const place = reglages().place;
  if (![place?.x, place?.y, place?.width, place?.height].every(Number.isInteger)) return {};
  const z = screen.getDisplayMatching(place).workArea;
  const visible =
    place.x < z.x + z.width - 100 &&
    place.x + place.width > z.x + 100 &&
    place.y >= z.y &&
    place.y < z.y + z.height - 40;
  return visible ? { x: place.x, y: place.y, width: place.width, height: place.height } : {};
}

function garderPlace(fen) {
  const place = { ...fen.getNormalBounds(), agrandie: fen.isMaximized() };
  enregistrer({ place });
}

function ouvrirFenetre() {
  const pleinEcran = !process.env.CARTOUCHE_FENETRE && !reglages().fenetre;
  const fen = new BrowserWindow({
    width: 1280,
    height: 800,
    ...placeGardee(),
    minWidth: 900,
    minHeight: 600,
    backgroundColor: "#101418",
    autoHideMenuBar: true,
    title: "Cartouche",
    // Sur Mac, le vrai plein écran ouvre un espace à part, où le jeu ne peut pas suivre.
    ...(MAC ? { simpleFullscreen: pleinEcran } : { icon: ICONE, fullscreen: pleinEcran }),
    webPreferences: {
      preload: path.join(__dirname, "..", "preload.cjs"),
      contextIsolation: true,
      sandbox: true,
      spellcheck: false,
      backgroundThrottling: false,
    },
  });
  if (MAC) {
    fen.setFullScreenable(false);
    if (pleinEcran) fen.setSimpleFullScreen(true);
  } else if (app.isPackaged)
    fen.setAppDetails({
      appId: ID,
      appIconPath: process.execPath,
      appIconIndex: 0,
      relaunchCommand: `"${process.execPath}"`,
      relaunchDisplayName: "Cartouche",
    });
  else fen.setAppDetails({ appId: ID, appIconPath: ICONE, appIconIndex: 0 });
  fen.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  fen.webContents.on("will-navigate", (e) => e.preventDefault());
  fen.loadFile(path.join(__dirname, "..", "..", "dist", "index.html"));
  if (!pleinEcran && reglages().place?.agrandie) fen.maximize();
  fen.on("close", (evenement) => {
    if (session.courante()) {
      evenement.preventDefault();
      const texte =
        "Une partie est en cours. Appuie sur Échap, puis Retour à l'accueil, avant de fermer Cartouche.";
      // Le jeu recouvre la page : le message passe par-dessus.
      if (cadre.visible()) direEnJeu(texte, 5000);
      else dire(texte, "erreur");
    } else if (commun.tache) {
      evenement.preventDefault();
      dire("Une opération est en cours. Attends qu'elle se termine.", "erreur");
    } else if (!enPleinEcran(fen)) garderPlace(fen);
  });
  // Sans IronMon, le jeu prend toute la place.
  session.accueillir({ fen, fiche: (run) => reglages().fiche && !!reglesDe(run) });
  fen.on("focus", () => verifierDossier());
  // Un clic sur la fiche ne doit pas priver le jeu du clavier. On attend que la souris soit relâchée :
  // elle déplace peut-être la fenêtre.
  fen.on("focus", async () => {
    await attendre(60);
    while (basEnfonce()) await attendre(50);
    const c = session.courante();
    if (c?.pret && !c.menu && !c.fin && !commun.saisie && !fen.isDestroyed() && fen.isFocused())
      cadre.viser();
  });
  for (const x of ["move", "resize", "restore", "enter-full-screen", "leave-full-screen"])
    fen.on(x, () => cadre.poser());
  fen.on("closed", () => fermerPastille());
  fen.webContents.on("before-input-event", (evenement, i) => {
    if (i.type === "keyDown" && i.key === "F11") {
      evenement.preventDefault();
      basculerPleinEcran();
    }
  });

  commun.fen = fen;
}

module.exports = { ID, ouvrirFenetre };
