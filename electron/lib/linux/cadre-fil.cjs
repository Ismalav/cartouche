// Le fil qui place les fenêtres du jeu sous Linux. Elles entrent dans celle de Cartouche, qui les porte
// avec elle : le bureau ne les voit plus.
const { parentPort } = require("worker_threads");
const x11 = require("./x11.cjs");

/** Hors de vue, mais toujours affichée : l'émulateur continue de dessiner, et reçoit ses touches. */
const LOIN = -20000;

const dernier = new Map(); // fenêtre → dernière découpe posée

/** « trou » : [gauche, haut, droite, bas]. Il laisse voir la fiche, dessinée dans la page. */
function morceaux({ l, h, trou }) {
  if (!trou) return [[0, 0, l, h]];
  const [x, y, d, b] = trou;
  return [
    [0, 0, l, y],
    [0, y, x, b - y],
    [d, y, l - d, b - y],
    [0, b, l, h - b],
  ].filter(([, , large, haute]) => large > 0 && haute > 0);
}

/** Une fenêtre jamais percée garde sa forme : rien à demander. */
function percer(fenetre, decoupe) {
  const cle = JSON.stringify(decoupe);
  if (cle === dernier.get(fenetre) || (!decoupe.trou && !dernier.has(fenetre))) return;
  x11.decouper(fenetre, morceaux(decoupe));
  dernier.set(fenetre, cle);
}

const dormir = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/** Le bureau l'a lâchée : rendue à la racine, et son état retiré. */
const lachee = (fenetre) =>
  [0, x11.laRacine()].includes(x11.parente(fenetre).parent) &&
  !x11.nombre(x11.propriete(fenetre, "WM_STATE"));

/**
 * Retire la fenêtre au bureau, et attend qu'il ait fini. Reprise trop tôt, il en garderait l'image pour
 * lui : le jeu tournerait dans Cartouche sans jamais s'y voir.
 */
function reprendre(fenetre) {
  x11.cacher(fenetre);
  for (let i = 0; i < 50 && !lachee(fenetre); i++) dormir(10);
  x11.liberer(fenetre);
}

/** « parent » : la fenêtre de Cartouche, ou la racine pour l'en faire sortir. */
function deplacer(fenetre, parent) {
  reprendre(fenetre);
  x11.adopter(fenetre, parent, LOIN, 0);
  x11.montrer(fenetre);
}

const actions = {
  poser({ parent, jeux, forcer }) {
    for (const { h: fenetre, cible, decoupe } of jeux) {
      const actuel = x11.parente(fenetre).parent;
      if (!actuel) continue;
      if (actuel !== parent) deplacer(fenetre, parent);
      const voulue = {
        ...(cible ?? { y: 0, l: 256, h: 192 }),
        ...((!cible || !decoupe) && { x: LOIN }),
      };
      const place = x11.place(fenetre);
      if (forcer || Object.keys(voulue).some((cle) => voulue[cle] !== place?.[cle]))
        x11.poser(fenetre, voulue);
      if (decoupe) percer(fenetre, decoupe);
    }
  },
  /** Hors de vue, mais déjà chez Cartouche : montrée au bureau, il en prendrait l'image pour lui. */
  voiler({ h: fenetre, parent }) {
    const actuel = x11.parente(fenetre).parent;
    if (actuel && actuel !== parent) deplacer(fenetre, parent);
  },
  detacher({ parent, jeux }) {
    if (jeux.includes(x11.enSaisie())) x11.viser(parent);
    for (const fenetre of jeux) if (x11.parente(fenetre).parent) deplacer(fenetre, x11.laRacine());
    dernier.clear();
  },
  /**
   * Le bureau ne donne le premier plan qu'à la fenêtre de Cartouche ; le jeu, dedans, reçoit ensuite le
   * clavier. Le demander quand Cartouche l'a déjà le lui rendrait juste après.
   */
  viser({ h: fenetre }) {
    const { parent } = x11.parente(fenetre);
    if (!parent) return;
    const dedans = () => [parent, ...x11.parente(parent).enfants].includes(x11.enSaisie());
    if (parent !== x11.laRacine() && !dedans()) {
      x11.activer(parent);
      for (let i = 0; i < 50 && !dedans(); i++) dormir(10);
    }
    x11.viser(fenetre);
  },
  // La barre des tâches passe déjà derrière une fenêtre en plein écran.
  couvrir() {},
  decouvrir() {},
};

parentPort.on("message", ({ n: numero, quoi, ...x }) => {
  try {
    actions[quoi](x);
  } catch (e) {
    console.error("Fenêtres :", e.message);
  }
  parentPort.postMessage(numero);
});
