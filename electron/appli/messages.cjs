// Les messages au joueur, dans la page ou par-dessus le jeu, et les opérations longues.
const path = require("path");
const { BrowserWindow } = require("electron");
const { palette } = require("../lib/couleurs.cjs");
const { t } = require("../lib/langue.cjs");
const { Souci } = require("../lib/util.cjs");
const { reglages } = require("./reglages.cjs");
const { pousser } = require("./etat.cjs");
const commun = require("./commun.cjs");

const dire = (texte, genre = "info", suite = {}) => {
  if (commun.fen && !commun.fen.isDestroyed())
    commun.fen.webContents.send("message", { texte: t(texte), genre, ...suite });
};

/** Petit message par-dessus le jeu, dans le style de l'appli. Il ne prend ni le clavier ni la souris. */
let pastille;
let cachePastille;

/** Les couleurs du joueur, s'il a changé celles du thème. */
function teintes() {
  const { fond, texte, accent } = palette(reglages().theme, reglages().couleurs) ?? {};
  return fond ? { fond, texte, accent } : {};
}

/** Quand le message affiché aura fini. */
let libre = 0;

/** « rang » : seulement pour un succès, qui s'affiche avec sa médaille. */
function direEnJeu(texte, duree = 2300, rang = "") {
  if (!pastille || pastille.isDestroyed()) {
    pastille = new BrowserWindow({
      width: 460,
      height: 90,
      show: false,
      frame: false,
      transparent: true,
      resizable: false,
      focusable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      hasShadow: false,
    });
    pastille.setIgnoreMouseEvents(true);
    pastille.setAlwaysOnTop(true, "screen-saver");
  }
  const { x, y, width } = commun.fen.getContentBounds();
  pastille.setBounds({ x: x + Math.round((width - 460) / 2), y: y + 14, width: 460, height: 90 });
  pastille
    .loadFile(path.join(__dirname, "..", "pastille.html"), {
      query: {
        message: t(texte),
        theme: reglages().theme,
        ...teintes(),
        rang,
        titre: rang && t("Succès débloqué"),
      },
    })
    .then(() => {
      if (!pastille || pastille.isDestroyed()) return;
      pastille.showInactive();
      // En plein écran, le jeu a pu repasser devant depuis le dernier message.
      pastille.moveTop();
    })
    .catch(() => {});
  libre = Date.now() + duree;
  clearTimeout(cachePastille);
  cachePastille = setTimeout(() => {
    if (pastille && !pastille.isDestroyed()) pastille.hide();
  }, duree);
}

/** Ces messages passent l'un après l'autre, sans couper le précédent. */
let attente = [];
let suivant = null;

function direSucces(nouveaux) {
  if (reglages().succes === "non") return;
  attente.push(...nouveaux.map((x) => ({ texte: x.titre, duree: 3500, rang: x.rang })));
  avancer();
}

function direATour(texte, duree) {
  attente.push({ texte, duree, rang: "" });
  avancer();
}

function avancer() {
  if (suivant || !attente.length) return;
  suivant = setTimeout(
    () => {
      suivant = null;
      const { texte, duree, rang } = attente.shift();
      direEnJeu(texte, duree, rang);
      if (rang && reglages().succes === "son") commun.fen.webContents.send("succes", rang);
      avancer();
    },
    Math.max(0, libre - Date.now() + 300),
  );
}

const direVitesse = (v) => direEnJeu(v === 1 ? "Vitesse normale" : t`Vitesse x${v}`);

/** Une fenêtre cachée garde environ 60 Mo : elle est recréée à la prochaine partie. */
function fermerPastille() {
  clearTimeout(cachePastille);
  clearTimeout(suivant);
  suivant = null;
  attente = [];
  libre = 0;
  pastille?.destroy();
  pastille = null;
}

/** Fait une opération longue en affichant où elle en est. Une seule à la fois. */
async function travail(texte, faire) {
  if (commun.tache) throw new Souci("Une opération est déjà en cours. Attends qu'elle se termine.");
  commun.tache = { texte, part: null };
  pousser();
  try {
    return await faire((x) => {
      commun.tache = x;
      pousser();
    });
  } finally {
    commun.tache = null;
    pousser();
  }
}

module.exports = { dire, direATour, direEnJeu, direSucces, direVitesse, fermerPastille, travail };
