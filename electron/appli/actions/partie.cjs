const cadre = require("../../lib/cadre.cjs");
const premierPlan = require("../../lib/premier-plan.cjs");
const relance = require("../../lib/relance.cjs");
const rom = require("../../lib/rom.cjs");
const runs = require("../../lib/runs.cjs");
const session = require("../../lib/session.cjs");
const { Souci } = require("../../lib/util.cjs");
const commun = require("../commun.cjs");
const { direVitesse } = require("../messages.cjs");
const { charger, redemarrer, relancer } = require("../parties.cjs");
const { EN_JEU, executer } = require("../raccourcis.cjs");
const { puisPousser } = require("./envoi.cjs");

const TOUS_LES_BOUTONS = 0x3fffff;

const jeuDevant = () => premierPlan.pid() === session.courante()?.pid;

async function sauver(emplacement) {
  if (!Number.isInteger(emplacement) || emplacement < 0 || emplacement > 9)
    throw new Souci("Emplacement invalide.");
  await session.sauver(emplacement);
}

/** Écrire dans la fiche demande le clavier : le jeu le reprend quand c'est fini. */
function saisir(oui) {
  commun.saisie = !!oui;
  if (oui) return commun.fen.focus();
  const partie = session.courante();
  if (partie?.pret && !partie.menu && !partie.fin && commun.fen.isFocused()) cadre.viser();
}

function garderDepart() {
  const partie = session.courante();
  if (!partie) throw new Souci("Le jeu n'est pas encore prêt.");
  const run = runs.obtenir(partie.run);
  relance.garderDepart(run, rom.famille(run.jeu));
}

/**
 * Quand l'émulateur lit lui-même la manette, on joue même si une autre fenêtre est devant : le raccourci
 * doit marcher aussi. Le jeu repasse devant, car l'émulateur n'écoute Cartouche qu'à cette place.
 */
async function raccourciManette(nom) {
  const partie = session.courante();
  if (!partie || !Object.hasOwn(EN_JEU, nom)) return;
  if (!jeuDevant()) {
    if (partie.relais || partie.menu) return;
    await cadre.viser();
  }
  await executer(nom);
}

module.exports = {
  charger,
  redemarrer,
  relancer,
  saisir,
  sauver,
  boutons: (masque) => session.boutons(jeuDevant() ? masque & TOUS_LES_BOUTONS : 0),
  manette: (sert) => {
    commun.manette = !!sert;
  },
  quitter: () => session.quitter(),
  raccourci: raccourciManette,
  reprendre: () => session.reprendre(),
  vitesse: (voulue) => direVitesse(session.changerVitesse(voulue)),
  ...puisPousser({ garderDepart }),
};
