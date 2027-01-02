// Les fenêtres des émulateurs, connues par leur agent, et les touches qu'on leur envoie. Une fenêtre est
// désignée par son numéro dans macOS.
const agents = require("./agents.cjs");
const objc = require("./objc.cjs");
const { F, MAJ, TOUCHE_MAJ, appui, numeroQt, toucheQt } = require("./touches.cjs");
const { avec } = require("../tenir.cjs");

const toutes = (pid) => (agents.de(pid)?.fenetres ?? []).map(({ n, titre }) => ({ h: n, titre }));

/** La plus grande fenêtre d'un programme : celle du jeu. */
function principale(pid) {
  const [grande] = [...(agents.de(pid)?.fenetres ?? [])].sort((a, b) => b.l * b.h - a.l * a.h);
  return grande?.n ?? null;
}

const titre = (h) => agents.deFenetre(h)?.fenetres.find((f) => f.n === h)?.titre ?? "";

/** « mod » : les modificateurs tenus en même temps. */
function presser(h, code, bas, mod) {
  const agent = agents.deFenetre(h);
  const demande = appui(code, bas, mod);
  if (!agent || !demande) return false;
  agent.demander("touche", { n: h, ...demande });
  return true;
}

function touche(pid, code, fois = 1) {
  const h = principale(pid);
  if (!h) return false;
  for (let i = 0; i < fois; i++) {
    presser(h, code, true);
    presser(h, code, false);
  }
  return true;
}

/** La touche va à la fenêtre elle-même, mais les menus de l'émulateur ne l'écoutent qu'au premier plan. */
function avecMaj(pid, code) {
  const h = principale(pid);
  if (!h || objc.devant() !== pid) return false;
  presser(h, TOUCHE_MAJ, true);
  presser(h, code, true, MAJ);
  presser(h, code, false, MAJ);
  presser(h, TOUCHE_MAJ, false);
  return true;
}

const quitter = (agent) => {
  agent?.demander("quitter");
  return !!agent;
};

/** Une touche que seul Cartouche peut envoyer, de F13 à F24 : code du système, code Qt, puis nom. */
const reservee = (n) => [F(n), F(n), `F${n}`];

module.exports = {
  F,
  reservee,
  pid: objc.devant,
  basEnfonce: objc.sourisEnfoncee,
  /** L'agent retire la bordure en posant la fenêtre : il n'y a pas à passer par le plein écran. */
  aBordure: () => false,
  /** Sur Mac, la barre de menus d'un émulateur n'est pas dans sa fenêtre. */
  hauteurAuDessus: () => 0,
  toutes,
  principale,
  titre,
  presser,
  touche,
  avecMaj,
  numeroQt,
  toucheQt,
  versSysteme: (code) => (appui(code, true) ? code : null),
  tenir: avec(presser),
  fermer: (pid) => quitter(agents.de(pid)),
  fermerFenetre: (h) => quitter(agents.deFenetre(h)),
};
