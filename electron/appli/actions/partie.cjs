const cadre = require("../../lib/cadre.cjs");
const objetsEnJeu = require("../../lib/objets-en-jeu.cjs");
const objetsEvenement = require("../../lib/objets-evenement.cjs");
const { fenetre } = require("../../lib/plateforme/index.cjs");
const relance = require("../../lib/relance.cjs");
const rom = require("../../lib/rom.cjs");
const runs = require("../../lib/runs.cjs");
const session = require("../../lib/session.cjs");
const { Souci } = require("../../lib/util.cjs");
const commun = require("../commun.cjs");
const { t } = require("../../lib/langue.cjs");
const fiche = require("../fiche.cjs");
const { direEnJeu, direVitesse } = require("../messages.cjs");
const { charger, redemarrer, relancer } = require("../parties.cjs");
const { EN_JEU, executer } = require("../raccourcis.cjs");
const { puisPousser } = require("./envoi.cjs");

const TOUS_LES_BOUTONS = 0x7fffff;

const jeuDevant = () => fenetre.pid() === session.courante()?.pid;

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

/** Le jeu doit tourner pour que sa mémoire se lise : il reprend d'abord. */
async function donnerObjetEnJeu(numero) {
  const partie = session.courante();
  if (!partie?.pret) throw new Souci("Le jeu n'est pas encore prêt.");
  const run = runs.obtenir(partie.run);
  const objet = objetsEvenement.lister(run.jeu).find((x) => x.numero === numero);
  if (!objet) throw new Souci("Cet objet n'existe pas dans ce jeu.");
  if (run.strict || runs.estIronmon(run.options)) throw new Souci("Cette run ne reçoit pas d'objet.");
  if (fiche.enCombat()) throw new Souci("Termine d'abord le combat.");
  await session.reprendre();
  const famille = rom.famille(run.jeu);
  const lecteur = await session.memoire(famille);
  try {
    await objetsEnJeu.donner(await lecteur?.sauvegarde(), famille, numero);
  } catch (e) {
    return direEnJeu(e instanceof Souci ? e.message : "L'objet n'a pas pu être ajouté.", 5000);
  }
  direEnJeu(t`${t(objet.nom)} est dans ton sac. Va ${t(objet.lieu)}.`, 6000);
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
  donnerObjetEnJeu,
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
