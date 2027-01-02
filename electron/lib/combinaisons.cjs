// Raccourcis de Cartouche pendant une partie : liste, valeurs de départ et règles. Partagé avec
// l'interface, sans dépendance à Node.
// Clavier : écriture d'Electron (« Shift+F2 »). Manette : bouton à tenir avec Select, ou null.
const ACTIONS = [
  ["pauseMenu", "Menu du jeu", "Escape", 9],
  ["sauver", "Sauvegarde rapide", "F5", 5],
  ["charger", "Recharger la dernière sauvegarde", "F9", 4],
  ["vitesse", "Vitesse suivante", "F6", 3],
  ["normale", "Vitesse normale", "Shift+F6", 14],
  ["pause", "Pause", "F4", 0],
  ["son", "Son", "F3", 1],
  ["capture", "Capture", "F8", 2],
  ["mort", "Compter une mort", "F2", 13],
  ["boss", "Boss battu, limite suivante", "Shift+F2", 12],
  ["redemarrer", "Redémarrer le jeu (deux fois)", "Shift+F9", 11],
  ["relancer", "Nouvelle tentative (deux fois)", "Shift+F1", 15],
  ["menu", "Retour à l'accueil", "F1", null],
  ["disposition", "Changer la disposition", "F10", null],
  ["inverser", "Inverser les écrans", "F7", null],
  ["pleinEcran", "Plein écran", "F11", null],
];

const DEPART = {
  clavier: Object.fromEntries(ACTIONS.map(([id, , k]) => [id, k])),
  manette: Object.fromEntries(ACTIONS.map(([id, , , b]) => [id, b])),
};

const SELECT = 8;
const FONCTIONS = Array.from({ length: 11 }, (_, i) => `F${i + 1}`);
/** F12 est exclu : Windows le réserve. Maj + F8 sert à Cartouche pour sauvegarder un jeu DS. */
const FORME = /^(Ctrl\+)?(Shift\+)?(F([1-9]|1[01])|[A-Z])$/;
const permise = (k) =>
  k === "Escape" || k === "Tab" || (typeof k === "string" && FORME.test(k) && k !== "Shift+F8");

/**
 * Une lettre qui sert dans le jeu ne peut pas servir de raccourci. « touches » : les touches du jeu au
 * clavier.
 */
const lettre = (k) => k.split("+").pop();
const enJeu = (k, touches) =>
  lettre(k).length === 1 && Object.values(touches).includes(lettre(k).charCodeAt(0));

/** La combinaison d'un appui, ou null si elle ne peut pas servir. */
function lireAppui({ key, ctrlKey, shiftKey, altKey, metaKey }) {
  if (altKey || metaKey) return null;
  const nom = key.length === 1 ? key.toUpperCase() : key;
  const k = (ctrlKey ? "Ctrl+" : "") + (shiftKey ? "Shift+" : "") + nom;
  return permise(k) ? k : null;
}

const SPECIALES = { Shift: 0x10, Ctrl: 0x11, Escape: 0x1b, Tab: 0x09 };
/** Les codes Windows des touches d'une combinaison, dans l'ordre. */
const codes = (k) =>
  k.split("+").map((x) => SPECIALES[x] ?? (x.length > 1 ? 0x6f + Number(x.slice(1)) : x.charCodeAt(0)));

const NOMS = { Shift: "Maj", Escape: "Échap" };
const morceaux = (k) => k.split("+").map((x) => NOMS[x] ?? x);

/**
 * Une action arrivée avec une mise à jour n'a pas encore de touche : elle prend la sienne, sauf si le
 * joueur s'en sert déjà pour autre chose.
 */
function ajouterNouvelles(choisis, depart) {
  if (!choisis) return depart;
  const prises = Object.values(choisis);
  const nouvelles = Object.keys(depart).filter((id) => choisis[id] === undefined);
  return {
    ...choisis,
    ...Object.fromEntries(nouvelles.map((id) => [id, prises.includes(depart[id]) ? null : depart[id]])),
  };
}

/**
 * Reprend ce qui est lisible. Une touche en double, ou devenue une touche du jeu, fait revenir au
 * départ.
 */
function completer(choisis, touches) {
  const { clavier: clavierDepart, manette: manetteDepart } = DEPART;
  const auClavier = ajouterNouvelles(choisis?.clavier, clavierDepart);
  const aLaManette = ajouterNouvelles(choisis?.manette, manetteDepart);
  const clavier = Object.fromEntries(
    Object.keys(clavierDepart).map((id) => {
      const k = auClavier[id];
      return [id, k === null || (permise(k) && !enJeu(k, touches)) ? k : clavierDepart[id]];
    }),
  );
  const bouton = (b) => b === null || (Number.isInteger(b) && b >= 0 && b < 16 && b !== SELECT);
  const manette = Object.fromEntries(
    Object.keys(manetteDepart).map((id) => [id, bouton(aLaManette[id]) ? aLaManette[id] : manetteDepart[id]]),
  );
  const unique = (carte) => {
    const prises = Object.values(carte).filter((touche) => touche !== null);
    return new Set(prises).size === prises.length;
  };
  return {
    clavier: unique(clavier) ? clavier : clavierDepart,
    manette: unique(manette) ? manette : manetteDepart,
  };
}

module.exports = { ACTIONS, DEPART, SELECT, FONCTIONS, enJeu, lireAppui, codes, morceaux, completer };
