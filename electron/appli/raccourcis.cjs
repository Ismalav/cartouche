// Les raccourcis en jeu, actifs seulement quand la fenêtre du jeu est au premier plan.
const { globalShortcut } = require("electron");
const journal = require("../lib/journal.cjs");
const session = require("../lib/session.cjs");
const runs = require("../lib/runs.cjs");
const cadre = require("../lib/cadre.cjs");
const touches = require("../lib/touches.cjs");
const combinaisons = require("../lib/combinaisons.cjs");
const premierPlan = require("../lib/premier-plan.cjs");
const { t } = require("../lib/langue.cjs");
const commun = require("./commun.cjs");
const { charger, redemarrerEnJeu, relancerEnJeu } = require("./parties.cjs");
const { dossierCaptures, reglages } = require("./reglages.cjs");
const { basculerPleinEcran, regler } = require("./changements.cjs");
const { morts, boss } = require("./compteurs.cjs");
const { direEnJeu, direVitesse } = require("./messages.cjs");

const EN_JEU = {
  sauver: () => session.sauver(runs.RAPIDE).then(() => "Sauvegarde rapide faite"),
  charger: async () => charger(runs.RAPIDE).then(() => "Sauvegarde rapide chargée"),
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

let raccourcisActifs = false;

function surveiller() {
  cadre.poser();
  const c = session.courante();
  cadre.couvrirEcran(commun.fen, c?.pid);
  const voulu = !!c && premierPlan.pid() === c.pid;
  if (voulu === raccourcisActifs) return;
  raccourcisActifs = voulu;
  if (!voulu) return globalShortcut.unregisterAll();
  const prises = Object.entries(lesRaccourcis())
    .filter(([k, nom]) => !globalShortcut.register(k, () => nom && executer(nom)) && nom)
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
