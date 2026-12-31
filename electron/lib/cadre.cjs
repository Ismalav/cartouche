// Pose les fenêtres du jeu dans celle de Cartouche : sans bordure, à leur taille, et attachées à elle.
// Azahar et mGBA en ont une, melonDS une par écran.
// Dans celle d'Azahar, un trou au-dessus du petit écran laisse voir la page, où se trouve la fiche du
// Pokémon.
// Ici, seulement le calcul des places : les appels à Windows partent d'un autre fil (cadre-fil.cjs).
if (process.platform === "darwin") {
  module.exports = require("./mac/cadre.cjs");
  return;
}
const path = require("path");
const { Worker } = require("worker_threads");
const koffi = require("koffi");
const { screen } = require("electron");
const { placer } = require("./plan.cjs");

let fil = null;
let dernierN = 0;
const attentes = new Map();

/** Les demandes sont faites dans l'ordre. La promesse se tient quand celle-ci est finie. */
function demander(quoi, x) {
  if (!fil) {
    fil = new Worker(path.join(__dirname, "cadre-fil.cjs"));
    fil.unref();
    fil.on("message", (numero) => {
      attentes.get(numero)?.();
      attentes.delete(numero);
    });
    fil.on("error", (e) => {
      console.error("Fenêtres :", e.message);
      fil = null;
      for (const f of attentes.values()) f();
      attentes.clear();
    });
  }
  return new Promise((ok) => {
    attentes.set(++dernierN, ok);
    fil.postMessage({ n: dernierN, quoi, ...x });
  });
}

const poignee = (fen) => Number(fen.getNativeWindowHandle().readBigInt64LE());
const adresse = (h) => Number(typeof h === "object" ? koffi.address(h) : h);

let cadre = null; // { fen, voir, visible, parent, jeux: [{ h, z }] }
const actif = () => !!cadre;

/**
 * Remet les fenêtres du jeu à leur place si quelque chose a changé. Appelé souvent : ne fait rien quand
 * tout est bon.
 */
function poser(forcer) {
  if (!cadre || cadre.fen.isDestroyed() || cadre.fen.isMinimized()) return;
  const contenu = cadre.fen.getContentBounds();
  const physique = screen.dipToScreenRect(cadre.fen, contenu);
  const k = physique.width / contenu.width;
  const enPixels = (v) => Math.round(v * k);
  const vue = cadre.voir();
  const plan = placer(contenu.width, contenu.height, vue);
  const zones = plan.ecrans ?? [plan.jeu];
  const fiche = plan.trou ? plan.fiche : null;
  // Certains pilotes donnent tout l'écran à un jeu OpenGL qui le remplit : nos messages passent alors
  // dessous. Un pixel de moins suffit à l'éviter.
  const hauteurMax = physique.height - (vue.opengl && cadre.fen.isFullScreen() ? 1 : 0);
  const hauteur = (z) => Math.min(enPixels(z.h), hauteurMax - enPixels(z.y));
  const jeux = cadre.jeux.map((x, i) => {
    const z = (x.z = zones[i]);
    return {
      h: adresse(x.h),
      cible: z && {
        x: physique.x + enPixels(z.x),
        y: physique.y + enPixels(z.y),
        l: enPixels(z.l),
        h: hauteur(z),
      },
      decoupe:
        z && cadre.visible
          ? {
              l: enPixels(z.l),
              h: hauteur(z),
              trou: fiche && [fiche.x, fiche.y, fiche.x + fiche.l, fiche.y + fiche.h].map(enPixels),
            }
          : null,
    };
  });
  return demander("poser", {
    parent: cadre.parent,
    jeux,
    forcer: !!forcer,
  });
}

const voiler = (h) => demander("voiler", { h: adresse(h) });

/**
 * « fenetresDuJeu » : la principale d'abord. « voir » rend la disposition et si la fiche est affichée.
 * Tout reste invisible jusqu'à montrer().
 */
function attacher(fenetresDuJeu, fen, voir) {
  cadre = {
    fen,
    voir,
    visible: false,
    jeux: fenetresDuJeu.map((h) => ({ h })),
    parent: poignee(fen),
  };
  fenetresDuJeu.forEach(voiler);
  poser(true);
}

/** Place d'une fenêtre du jeu, ou null si la disposition ne la montre pas. */
const zone = (h) => cadre?.jeux.find((x) => x.h === h)?.z ?? null;

/** « emulateur » : le programme du jeu en cours, ou null après la partie. */
function couvrirEcran(fen, emulateur) {
  if (!fen || fen.isDestroyed()) return;
  const parent = poignee(fen);
  if (!emulateur || !fen.isFullScreen()) return demander("decouvrir", { parent });
  return demander("couvrir", { parent, programmes: [emulateur, process.pid] });
}

const viser = async () => {
  if (cadre) await demander("viser", { h: adresse(cadre.jeux[0].h) });
};

function montrer() {
  if (!cadre) return;
  cadre.visible = true;
  poser(true);
  return viser();
}

function cacher() {
  if (!cadre) return;
  cadre.visible = false;
  return poser(true);
}

/**
 * À faire avant de fermer l'émulateur : Windows détruit une fenêtre attachée en même temps que son
 * parent.
 */
async function detacher() {
  if (!cadre) return;
  const { parent } = cadre;
  const jeux = cadre.jeux.map((x) => adresse(x.h));
  cadre = null;
  await demander("detacher", { parent, jeux });
}

const oublier = () => {
  cadre = null;
};

module.exports = {
  zone,
  actif,
  attacher,
  voiler,
  poser,
  montrer,
  cacher,
  viser,
  couvrirEcran,
  detacher,
  oublier,
  visible: () => !!cadre?.visible,
};
