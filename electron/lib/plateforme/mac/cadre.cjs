// Pose les fenêtres du jeu sur celle de Cartouche. macOS ne permet pas de les y attacher : elles suivent
// la sienne, et les deux programmes se passent le premier plan.
const { app, screen } = require("electron");
const agents = require("./agents.cjs");
const objc = require("./objc.cjs");
const { attendre } = require("../../util.cjs");

const hotes = new Map(); // numéro de fenêtre → fenêtre de Cartouche
const ESSAIS = 3;
let derniere = null; // la dernière pose demandée : { parent, jeux }

const utilisable = (fen) => !!fen && !fen.isDestroyed() && !fen.isMinimized() && fen.isVisible();

async function jusqua(condition, delai) {
  const fin = Date.now() + delai;
  while (!condition()) {
    if (Date.now() > fin) return false;
    await attendre(10);
  }
  return true;
}

/** Cartouche repasse devant, même depuis un autre programme : une demande simple serait refusée. */
async function reprendreDevant(fen) {
  app.focus({ steal: true });
  fen.focus();
  await jusqua(() => objc.devant() === process.pid, 500);
}

const voiler = (h) => agents.deFenetre(h)?.demander("voiler", { n: h });

const actions = {
  async poser({ parent, jeux }) {
    derniere = { parent, jeux };
    if (!utilisable(hotes.get(parent))) return;
    await Promise.all(
      jeux.map(({ h, cible, decoupe }) =>
        cible
          ? agents.deFenetre(h)?.demander("poser", {
              n: h,
              ...cible,
              sur: parent,
              visible: !!decoupe,
              trou: decoupe?.trou ?? null,
            })
          : voiler(h),
      ),
    );
  },
  voiler: ({ h }) => voiler(h),
  async viser({ h }) {
    const agent = agents.deFenetre(h);
    const fen = hotes.get(derniere?.parent);
    // Juste après un autre changement, macOS peut ignorer la demande.
    for (let essai = 0; agent && essai < ESSAIS && objc.devant() !== agent.pid; essai++) {
      if (objc.devant() !== process.pid && utilisable(fen)) await reprendreDevant(fen);
      objc.ceder(agent.pid);
      await agent.demander("activer", { n: h });
      await jusqua(() => objc.devant() === agent.pid, 300);
    }
  },
  /** Après un autre changement, macOS peut ignorer la demande : sans elle, le clavier resterait au jeu. */
  async reprendre({ fen }) {
    for (let essai = 0; !fen.isDestroyed() && essai < ESSAIS; essai++) {
      await reprendreDevant(fen);
      if (objc.devant() === process.pid) return;
    }
  },
  /** Un jeu fermé au premier plan le laisserait à un autre programme : Cartouche le reprend avant. */
  async detacher({ parent, jeux }) {
    derniere = null;
    const agent = agents.deFenetre(jeux[0]);
    const fen = hotes.get(parent);
    if (!agent || objc.devant() !== agent.pid || !utilisable(fen)) return;
    await agent.demander("ceder", { pid: process.pid });
    await reprendreDevant(fen);
  },
  /** En plein écran, les barres de macOS s'effacent aussi pendant que le jeu est devant. */
  couvrir: ({ programmes }) => cacherBarres(agents.de(programmes[0]), true),
  decouvrir: () => Promise.all(agents.tous().map((agent) => cacherBarres(agent, false))),
};

async function cacherBarres(agent, cachees) {
  if (!agent || !!agent.barresCachees === cachees) return;
  if (await agent.demander("barres", { cachees })) agent.barresCachees = cachees;
}

let file = Promise.resolve();
let poseEnAttente = null;

/**
 * Les demandes sont faites dans l'ordre. Pendant que la fenêtre bouge, seule la dernière place compte :
 * elle remplace celle qui attend encore.
 */
function demander(quoi, x) {
  if (quoi === "poser" && poseEnAttente) {
    poseEnAttente.x = x;
    return poseEnAttente.fin;
  }
  const demande = { x };
  poseEnAttente = quoi === "poser" ? demande : null;
  demande.fin = file = file
    .then(() => {
      if (poseEnAttente === demande) poseEnAttente = null;
      return actions[quoi](demande.x);
    })
    .then(
      () => {},
      (erreur) => console.error("Fenêtres :", erreur.message),
    );
  return demande.fin;
}

const reposer = () => derniere && demander("poser", derniere);

/** Le numéro de la fenêtre dans macOS. La première fois, on suit aussi ce qui lui arrive. */
function poignee(fen) {
  const numero = Number(fen.getMediaSourceId().split(":")[1]);
  if (hotes.has(numero)) return numero;
  hotes.set(numero, fen);
  fen.on("focus", reposer);
  // Réduite ou cachée, elle emporte celles du jeu. Elles reviennent avec elle.
  for (const evenement of ["minimize", "hide"])
    fen.on(evenement, () => derniere?.jeux.forEach(({ h }) => demander("voiler", { h })));
  for (const evenement of ["restore", "show"]) fen.on(evenement, reposer);
  fen.once("closed", () => hotes.delete(numero));
  return numero;
}

// Un clic sur le jeu le fait passer devant les autres programmes : Cartouche le suit, juste dessous.
agents.evenements.on("devant", (agent, dessous) => {
  const fen = hotes.get(derniere?.parent);
  if (dessous && utilisable(fen) && derniere.jeux.some(({ h }) => h === dessous))
    objc.passerSous(fen, dessous);
});

module.exports = {
  adresse: (h) => h,
  demander,
  poignee,
  reprendre: (fen) => demander("reprendre", { fen }),
  /** Sur Mac, tout se compte en points, comme dans Electron. */
  surEcran: (fen, zone) => zone,
  /** L'agent a retiré la bordure : l'émulateur n'en compte pas. */
  bordures: () => undefined,
  /** Un point vaut deux pixels de l'image sur un écran Retina. */
  densite: (fen) => screen.getDisplayMatching(fen.getBounds()).scaleFactor,
  dedans: false,
};
