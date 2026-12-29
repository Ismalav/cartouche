// Image de la fenêtre d'un émulateur sur macOS. Lire la mémoire d'un autre programme y est réservé aux
// outils de développement : pas de fiche du Pokémon sur DS.
const apple = require("./apple.cjs");

const TITRE = 28; // hauteur de la barre de titre, en points

/** { l, h, px } en BVRA, ou null si macOS n'a pas donné l'accès à l'enregistrement de l'écran. */
async function photographier(fenetre) {
  const { desktopCapturer, screen } = require("electron");
  const p = apple.place(fenetre);
  const nom = apple.titre(fenetre);
  if (!p || !nom) return null;
  const k = screen.getDisplayMatching({ x: p.x, y: p.y, width: p.l, height: p.h }).scaleFactor;
  let sources;
  try {
    sources = await desktopCapturer.getSources({
      types: ["window"],
      thumbnailSize: { width: Math.round(p.l * k), height: Math.round(p.h * k) },
    });
  } catch {
    return null;
  }
  // Le titre de melonDS change chaque seconde ; son début, « [w1] », reste.
  const debut = /^\[w\d+\]/.exec(nom)?.[0] ?? nom;
  const image = sources.find((s) => s.name.startsWith(debut))?.thumbnail;
  if (!image || image.isEmpty()) return null;
  const { width, height } = image.getSize();
  const barre = Math.round((TITRE * height) / p.h);
  const jeu = image.crop({ x: 0, y: barre, width, height: height - barre });
  const { width: l, height: h } = jeu.getSize();
  return { l, h, px: jeu.toBitmap() };
}

const illisible = () => {
  throw new Error("Programme illisible");
};

module.exports = { ouvrir: illisible, fermer() {}, lire: () => null, zones: () => [], photographier };
