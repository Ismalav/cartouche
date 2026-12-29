// Pose les fenêtres du jeu par-dessus celle de Cartouche. macOS ne laisse pas une appli ranger la fenêtre
// d'une autre dans la sienne : elles gardent leur barre de titre et suivent celle de Cartouche.
const { app } = require("electron");
const apple = require("./apple.cjs");
const { placer } = require("../plan.cjs");

let cadre = null; // { fen, voir, visible, jeux: [{ h, z, cible }] }

/** Appelé souvent : une fenêtre n'est déplacée que si sa place a changé, le joueur garde la main dessus. */
function poser(forcer) {
  if (!cadre?.visible || cadre.fen.isDestroyed() || cadre.fen.isMinimized()) return;
  const contenu = cadre.fen.getContentBounds();
  const plan = placer(contenu.width, contenu.height, cadre.voir());
  const zones = plan.ecrans ?? [plan.jeu];
  cadre.jeux.forEach((x, i) => {
    x.z = zones[i];
    // Un écran que la disposition ne montre pas se range derrière l'autre.
    const z = x.z ?? zones.find(Boolean);
    const cible = { x: contenu.x + z.x, y: contenu.y + z.y, l: z.l, h: z.h };
    const cle = JSON.stringify(cible);
    if (!forcer && cle === x.cible) return;
    x.cible = cle;
    apple.placer(x.h, cible);
  });
}

function attacher(fenetresDuJeu, fen, voir) {
  cadre = { fen, voir, visible: false, jeux: fenetresDuJeu.map((h) => ({ h })) };
}

const zone = (h) => cadre?.jeux.find((x) => x.h === h)?.z ?? null;

/** La principale en dernier : c'est elle qui reçoit le clavier. */
async function viser() {
  if (!cadre) return;
  for (const x of cadre.jeux.toReversed()) if (x.z || x === cadre.jeux[0]) apple.devant(x.h);
}

function montrer() {
  if (!cadre) return;
  cadre.visible = true;
  poser(true);
  return viser();
}

/** Cartouche repasse devant : sa fenêtre recouvre celles du jeu. */
async function cacher() {
  if (!cadre) return;
  cadre.visible = false;
  if (cadre.fen.isDestroyed()) return;
  app.focus({ steal: true });
  cadre.fen.moveTop();
}

const oublier = () => {
  cadre = null;
};

module.exports = {
  zone,
  actif: () => !!cadre,
  attacher,
  voiler() {},
  poser,
  montrer,
  cacher,
  viser,
  detacher: async () => oublier(),
  oublier,
  visible: () => !!cadre?.visible,
};
