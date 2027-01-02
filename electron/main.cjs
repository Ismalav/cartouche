// Démarrage de Cartouche. Le reste est rangé par sujet : appli/ pour l'application, lib/ pour les jeux
// et les émulateurs.
const fs = require("fs");
const path = require("path");
const { app, dialog, ipcMain } = require("electron");
const carte = require("./lib/carte.cjs");
const chemins = require("./lib/chemins.cjs");
const journal = require("./lib/journal.cjs");
const langue = require("./lib/langue.cjs");
const majs = require("./lib/maj.cjs");
const { application, manette: manettes } = require("./lib/plateforme/index.cjs");
const session = require("./lib/session.cjs");
const themes = require("./lib/themes.cjs");
const { Souci } = require("./lib/util.cjs");
application.preparer(app);
const commun = require("./appli/commun.cjs");
const images = require("./appli/images.cjs");
const actions = require("./appli/actions/index.cjs");
const { marquerNouveautesLues } = require("./appli/cadeaux.cjs");
const { lancerObs } = require("./appli/changements.cjs");
const { pousser } = require("./appli/etat.cjs");
const { ID, ouvrirFenetre } = require("./appli/fenetre.cjs");
const rapport = require("./appli/rapport.cjs");
const { fermerPastille } = require("./appli/messages.cjs");
const { suivreDiscord } = require("./appli/statut-discord.cjs");
const { poserThemeDuMoment } = require("./appli/themes.cjs");
const { langueVoulue } = require("./appli/reglages.cjs");
require("./appli/deroulement.cjs");

const { t } = langue;
rapport.surveiller();
rapport.suivrePartie();

/** La page demande une action par son nom. Une erreur prévue revient en clair, les autres sont notées. */
ipcMain.handle("action", async (_e, nom, ...args) => {
  if (!Object.hasOwn(actions, nom)) return { erreur: t("Action inconnue.") };
  try {
    return { valeur: await actions[nom](...args) };
  } catch (erreur) {
    if (erreur instanceof Souci) {
      journal.noter(`Refusé, ${nom} :`, erreur.message);
      return { erreur: erreur.message };
    }
    console.error(nom, erreur);
    return {
      erreur:
        erreur.code === "ENOSPC"
          ? t("Le disque est plein. Libère de la place, puis réessaie.")
          : t`Erreur inattendue : ${erreur.message}`,
    };
  }
});

async function choisirCarte() {
  commun.carte = await carte.detecter();
  commun.pilotes = await rapport.pilotesGraphiques();
  pousser();
}

function surveillerMaj() {
  majs.nettoyer();
  setTimeout(() => commun.maj.verifier(), 4000);
  setInterval(() => commun.maj.verifier(), 4 * 3600 * 1000);
}

/**
 * La page reçoit la manette à chaque changement. Ceux qui ne changent rien d'utile (stick au repos qui
 * tremble) ne partent pas. Les manettes Xbox et les autres arrivent par deux chemins.
 */
function lireManettes() {
  const derniers = {};
  const ouverte = () => !!commun.fen && !commun.fen.isDestroyed();
  const envoyer = (genre) => (manette) => {
    const cle = JSON.stringify(
      manette && [manette.id, manette.boutons, manette.axes.map((v) => Math.round(v * 20))],
    );
    if (cle === derniers[genre] || !ouverte()) return;
    derniers[genre] = cle;
    commun.manettes[genre] = !!manette;
    commun.fen.webContents.send("manette", genre, manette);
  };
  commun.fen.webContents.on("did-finish-load", () => {
    for (const genre of Object.keys(derniers)) delete derniers[genre];
  });
  const vite = () => !!session.courante() || (ouverte() && commun.fen.isFocused());
  manettes.suivre(envoyer("xbox"), vite);
  manettes.suivreAutres(envoyer("autre"), vite);
}

/** Un dossier des thèmes illisible ne doit pas empêcher de jouer. */
function habiller() {
  try {
    poserThemeDuMoment();
  } catch (erreur) {
    console.error("Thème du moment :", erreur.message);
  }
}

function demarrer() {
  application.identifier(app, ID);
  images.servir();
  langue.definir(langueVoulue());
  lancerObs();
  // Première installation : rien n'est nouveau pour ce joueur.
  if (!fs.existsSync(chemins.jeux)) marquerNouveautesLues();
  habiller();
  ouvrirFenetre();
  rapport.commencer();
  lireManettes();
  surveillerMaj();
  choisirCarte();
  suivreDiscord();
  themes.surveiller(pousser);
}

/** Sans ça, l'appli resterait ouverte sans fenêtre, et bloquerait les lancements suivants. */
function abandonner(erreur) {
  console.error(erreur);
  dialog.showErrorBox("Cartouche", t`Cartouche n'a pas pu démarrer : ${erreur.message}`);
  app.exit(1);
}

commun.maj = majs.creer({
  version: app.getVersion(),
  installee: app.isPackaged,
  change: () => pousser(),
  quitter: () => app.quit(),
});

// Le profil du navigateur suit le dossier de données, pour que les essais n'y touchent pas.
app.setPath("userData", path.join(chemins.base, "profil"));
// La page doit continuer à lire la manette quand le jeu la recouvre.
app.commandLine.appendSwitch("disable-features", "CalculateNativeWinOcclusion");
app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");

if (!app.requestSingleInstanceLock()) app.quit();
else {
  images.declarer();
  app.on("second-instance", () => {
    commun.fen?.show();
    commun.fen?.focus();
  });
  app.whenReady().then(demarrer).catch(abandonner);
  app.on("before-quit", fermerPastille);
  app.on("window-all-closed", () => app.quit());
}
