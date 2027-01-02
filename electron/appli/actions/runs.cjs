const fs = require("fs");
const path = require("path");
const { shell } = require("electron");
const relance = require("../../lib/relance.cjs");
const runs = require("../../lib/runs.cjs");
const session = require("../../lib/session.cjs");
const { Souci } = require("../../lib/util.cjs");
const { boss, morts, soinPlus, soins } = require("../compteurs.cjs");
const { marquer, noter } = require("../fiche.cjs");
const { jeu } = require("../jeux.cjs");
const { batimentsOrigine, jouer, nouvelleRun } = require("../parties.cjs");
const ailleurs = require("../reprise-ailleurs.cjs");
const succes = require("../succes.cjs");
const { puisPousser } = require("./envoi.cjs");

function renommer(id, nom) {
  nom = runs.nomPropre(nom);
  if (!nom) throw new Souci("Donne un nom à la run.");
  runs.modifier(id, { nom });
}

function supprimerRun(id) {
  if (session.courante()?.run === id) throw new Souci("Ferme d'abord la partie en cours.");
  runs.supprimer(id);
}

async function ouvrirJournal(id) {
  const journal = path.join(runs.dossier(id), "journal-spoilers.log");
  if (!fs.existsSync(journal)) throw new Souci("Cette run n'a pas de journal.");
  await shell.openPath(journal);
}

function listerSucces(cle) {
  succes.compterRuns();
  return succes.pour(jeu(cle).cle);
}

module.exports = {
  batimentsOrigine,
  boss,
  chercherSauvegardes: ailleurs.chercher,
  choisirSauvegarde: ailleurs.choisir,
  regarderSauvegarde: ailleurs.regarder,
  importerSauvegarde: ailleurs.importer,
  jouer,
  marquer,
  morts,
  noter,
  nouvelleRun,
  ouvrirJournal,
  soinPlus,
  soins,
  seed: (id) => runs.obtenir(id).seed,
  succes: listerSucces,
  effacerSucces: (cle) => succes.effacer(cle ? jeu(cle).cle : null),
  ...puisPousser({
    renommer,
    supprimerRun,
    garder: (id, oui) => runs.modifier(id, { gardee: !!oui }),
    mortsDefinitives: (id, oui) => runs.modifier(id, { definitif: !!oui }),
    leverStrict: (id) => runs.modifier(id, { strict: false, strictLeve: true }),
    oublierDepart: (cle) => relance.oublierDepart(jeu(cle).cle),
    renommerEtat: (id, n, nom) => runs.renommerEtat(runs.obtenir(id), n, nom),
    restaurerRun: (dossier) => runs.restaurer(dossier),
    supprimerEtat: (id, n) => runs.supprimerEtat(runs.obtenir(id), n),
    viderSupprimees: () => runs.viderSupprimees(),
  }),
};
