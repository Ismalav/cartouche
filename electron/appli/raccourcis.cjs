// Les raccourcis en jeu, actifs seulement quand la fenêtre du jeu est au premier plan.
const { globalShortcut } = require("electron");
const journal = require("../lib/journal.cjs");
const session = require("../lib/session.cjs");
const runs = require("../lib/runs.cjs");
const cadre = require("../lib/cadre.cjs");
const touches = require("../lib/touches.cjs");
const combinaisons = require("../lib/combinaisons.cjs");
const { cadre: systeme, fenetre } = require("../lib/plateforme/index.cjs");
const { t } = require("../lib/langue.cjs");
const commun = require("./commun.cjs");
const { charger, redemarrerEnJeu, relancerEnJeu } = require("./parties.cjs");
const { dossierCaptures, reglages } = require("./reglages.cjs");
const { basculerPleinEcran, regler } = require("./changements.cjs");
const { morts, boss } = require("./compteurs.cjs");
const { direEnJeu, direVitesse } = require("./messages.cjs");

/** La plus récente, quel que soit son emplacement. */
async function rechargerDerniere() {
  const emplacement = session.derniereSauvegarde() ?? runs.RAPIDE;
  await charger(emplacement);
  return emplacement === runs.RAPIDE ? "Sauvegarde rapide chargée" : t`Emplacement ${emplacement} chargé`;
}

const EN_JEU = {
  sauver: () => session.sauver(runs.RAPIDE).then(() => "Sauvegarde rapide faite"),
  charger: rechargerDerniere,
  capture: () => session.capturer(dossierCaptures()).then(() => "Capture enregistrée dans Images, Cartouche"),
  vitesse: () => direVitesse(session.changerVitesse()),
  normale: () => direVitesse(session.changerVitesse(1)),
  son: () => {
    const muet = !reglages().son;
    regler("son", muet);
    return muet ? t("Son remis") : t("Son coupé");
  },
  pause: () => session.pause(),
  mort: () => morts(session.courante().run, 1),
  boss: () => boss(session.courante().run, 1),
  menu: () => session.quitter(),
  pauseMenu: () => {
    session.ouvrirMenu().catch((e) => direEnJeu(e.message));
  },
  redemarrer: () => redemarrerEnJeu(),
  relancer: () => relancerEnJeu(),
  disposition: () => {
    session.changerDisposition();
  },
  inverser: () => {
    session.inverser();
  },
  pleinEcran: () => basculerPleinEcran(),
};

/**
 * Les raccourcis du joueur. Les touches F1 à F11 sans raccourci sont retenues : l'émulateur s'en
 * servirait, F8 par exemple charge un état dans melonDS.
 */
function lesRaccourcis() {
  const r = reglages();
  const { clavier } = combinaisons.completer(r.raccourcis, touches.completer(r.touches).clavier);
  return {
    ...Object.fromEntries(combinaisons.FONCTIONS.map((k) => [k, null])),
    ...Object.fromEntries(
      Object.entries(clavier)
        .filter(([, k]) => k)
        .map(([nom, k]) => [k, nom]),
    ),
  };
}

const executer = async (nom) => {
  journal.noter("Raccourci", nom);
  try {
    const x = await EN_JEU[nom]();
    if (x) direEnJeu(x);
  } catch (e) {
    journal.noter(`Raccourci ${nom} :`, e);
    direEnJeu(e.message);
  }
};

const attendre = (ms) => new Promise((resoudre) => setTimeout(resoudre, ms));

async function attendreRelache(codes, delai = Infinity) {
  const fin = Date.now() + delai;
  while (fenetre.tenue && codes.some(fenetre.tenue) && Date.now() < fin) await attendre(20);
}

const enfonces = new Set();
const DELAI_MAJ = 1500;

/**
 * Windows répète un raccourci tant que la touche est tenue : un seul appui compte. Maj et Ctrl doivent
 * être relâchés avant : l'émulateur les lirait avec la touche que Cartouche lui envoie, et l'ignorerait.
 */
async function surTouche(combinaison, nom) {
  if (!nom || enfonces.has(nom)) return;
  enfonces.add(nom);
  const codes = combinaisons.codes(combinaison);
  await attendreRelache(codes.slice(0, -1), DELAI_MAJ);
  executer(nom);
  await attendreRelache(codes);
  enfonces.delete(nom);
}

let raccourcisActifs = false;

/**
 * Sous Linux, le bureau donne le clavier à la fenêtre de Cartouche, sans prévenir Electron quand le jeu
 * l'avait. Le jeu le reprend, sauf si le joueur écrit dans la fiche ou tient la souris.
 */
function rendreClavier(c) {
  if (!c?.pret || c.menu || c.fin || commun.saisie || !cadre.visible()) return;
  if (fenetre.pid() === process.pid && !fenetre.basEnfonce()) cadre.viser();
}

/**
 * Sous Linux, le jeu est dans la fenêtre de Cartouche : la page croit garder le clavier, et prendrait la
 * manette pour elle.
 */
function prevenirPage(jeuDevant) {
  if (!commun.fen || commun.fen.isDestroyed()) return;
  if (jeuDevant) commun.fen.blurWebView();
  else commun.fen.focusOnWebView();
}

function surveiller() {
  cadre.poser();
  const c = session.courante();
  cadre.couvrirEcran(commun.fen, c?.pid);
  if (systeme.dedans) rendreClavier(c);
  const voulu = !!c && fenetre.pid() === c.pid;
  if (voulu === raccourcisActifs) return;
  raccourcisActifs = voulu;
  if (systeme.dedans) prevenirPage(voulu);
  if (!voulu) return globalShortcut.unregisterAll();
  const prises = Object.entries(lesRaccourcis())
    .filter(([k, nom]) => !globalShortcut.register(k, () => surTouche(k, nom)) && nom)
    .map(([nom]) =>
      combinaisons
        .morceaux(nom)
        .map((x) => t(x))
        .join(" + "),
    );
  if (prises.length) direEnJeu(t`${prises.join(", ")} : touche déjà utilisée par un autre logiciel.`);
}

// Le premier plan n'est surveillé que pendant une partie.
let veille = null;

function commencerVeille() {
  if (veille) return;
  veille = setInterval(surveiller, 250);
  surveiller();
}

function arreterVeille() {
  surveiller();
  clearInterval(veille);
  veille = null;
}

module.exports = { EN_JEU, executer, commencerVeille, arreterVeille };
