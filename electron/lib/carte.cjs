// Choix de la carte graphique du jeu : la vraie carte (Nvidia, AMD, Intel Arc) avant la puce du
// processeur. Sans Vulkan 1.1, le jeu passe en OpenGL.
const { carte } = require("./plateforme/index.cjs");
const V11 = (1 << 22) | (1 << 12);
const ORDRE = { 2: 0, 1: 1, 3: 2 }; // VkPhysicalDeviceType : 2 = carte dédiée, 1 = intégrée, 3 = virtuelle

function choisir(cartes) {
  const classees = cartes
    .map((c, i) => ({ ...c, i }))
    .filter((c) => c.version >= V11 && c.genre in ORDRE)
    .sort((a, b) => ORDRE[a.genre] - ORDRE[b.genre]);
  return classees[0]
    ? { rendu: "vulkan", numero: classees[0].i, nom: classees[0].nom, dediee: classees[0].genre === 2 }
    : { rendu: "opengl", numero: 0, nom: null, dediee: false };
}

let memo = null;

const detecter = () => (memo ??= carte.lister().then(choisir));

/** Le rendu demandé dans Options, s'il existe sur ce système. Sinon, celui que la carte permet. */
const retenir = (voulu, detecte, possibles = carte.rendus) => (possibles.includes(voulu) ? voulu : detecte);

module.exports = { detecter, choisir, retenir, rendus: carte.rendus, rendusDs: carte.rendusDs };
