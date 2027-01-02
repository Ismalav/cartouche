// Accès aux fenêtres sous Linux. Une touche est ici { signe, etat } : ce qu'elle écrit, et les Maj et
// Ctrl à tenir avec elle. Son numéro dépend du clavier : il n'est cherché qu'à l'envoi.
const x11 = require("./x11.cjs");

const MAJ = 1;
const CTRL = 4;
const CLIC_GAUCHE = 0x100;
const CLIC_DROIT = 0x400;
const F1 = 0xffbe;

const pidDe = (fenetre) => x11.nombre(x11.propriete(fenetre, "_NET_WM_PID"));

/** Le programme qui reçoit le clavier. Le jeu est une fenêtre dans celle de Cartouche. */
function pid() {
  let fenetre = x11.enSaisie();
  while (fenetre > 1 && fenetre !== x11.laRacine()) {
    const trouve = pidDe(fenetre);
    if (trouve) return trouve;
    fenetre = x11.parente(fenetre).parent;
  }
  return 0;
}

const basEnfonce = () => (x11.boutonsTenus() & (CLIC_GAUCHE | CLIC_DROIT)) !== 0;
const titre = (fenetre) => x11.propriete(fenetre, "_NET_WM_NAME").toString("utf8");

/** Celles du bureau et de la racine, puis ce qu'elles portent : le jeu est dans celle de Cartouche. */
function lesFenetres() {
  const liste = x11.propriete(x11.laRacine(), "_NET_CLIENT_LIST");
  const duBureau = Array.from({ length: liste.length / 4 }, (_, i) => liste.readUInt32LE(i * 4));
  const dehors = [...duBureau, ...x11.parente(x11.laRacine()).enfants];
  return [...new Set(dehors.flatMap((f) => [f, ...x11.parente(f).enfants]))];
}

/** Les fenêtres d'un programme, sans les morceaux dont elles sont faites. */
const siennes = (cible) =>
  lesFenetres().filter((f) => pidDe(f) === cible && pidDe(x11.parente(f).parent) !== cible);

/** Toutes les fenêtres visibles d'un programme, avec leur titre. */
const toutes = (cible) =>
  siennes(cible)
    .filter(x11.affichee)
    .map((h) => ({ h, titre: titre(h) }));

const aire = (fenetre) => {
  const { l, h } = x11.place(fenetre) ?? { l: 0, h: 0 };
  return l * h;
};
const plusGrande = (fenetres) => fenetres.toSorted((a, b) => aire(b) - aire(a))[0] ?? null;

/** La plus grande fenêtre d'un programme. */
const principale = (cible) => plusGrande(siennes(cible));

/** Hauteur, en pixels, de ce que le programme affiche au-dessus de l'image du jeu. */
function hauteurAuDessus(fenetre) {
  const image = plusGrande(x11.parente(fenetre).enfants);
  return image ? x11.place(image).y : 0;
}

const presser = (fenetre, laquelle, bas) => {
  const code = x11.codeDuSigne(laquelle.signe);
  if (!code) return false;
  x11.touche(fenetre, code, bas, laquelle.etat);
  return true;
};

const deSigne = (signe, etat = 0) => ({ signe, etat });

/** Signe X11 d'une touche du clavier, connue par son code Qt. */
const VERS_X11 = {
  16777235: 0xff52,
  16777237: 0xff54,
  16777234: 0xff51,
  16777236: 0xff53,
  16777220: 0xff0d,
  16777221: 0xff8d,
  16777219: 0xff08,
  16777248: 0xffe1,
  16777249: 0xffe3,
  16777252: 0xffe5,
  16777222: 0xff63,
  16777223: 0xffff,
  16777232: 0xff50,
  16777233: 0xff57,
  16777238: 0xff55,
  16777239: 0xff56,
};
const versWindows = (code) => deSigne(VERS_X11[code] ?? (code >= 65 && code <= 90 ? code + 32 : code));

/**
 * F13 à F24 n'existent pas sur un clavier Linux : ce sont ici Maj + Ctrl + F1 à F12. Rend la touche, son
 * code Qt et son nom.
 */
const [QT_F1, QT_MAJ, QT_CTRL] = [16777264, 0x02000000, 0x04000000];
const reservee = (n) => [
  deSigne(F1 + n - 13, MAJ | CTRL),
  QT_F1 + n - 13 + QT_MAJ + QT_CTRL,
  `Ctrl+Shift+F${n - 12}`,
];

/** Rien ne part si le jeu n'est pas au premier plan : il n'écouterait pas. */
function avecMaj(cible, laquelle) {
  if (pid() !== cible) return false;
  const fenetre = principale(cible);
  for (const bas of [true, false]) presser(fenetre, { ...laquelle, etat: MAJ }, bas);
  return true;
}

function touche(cible, laquelle, fois = 1) {
  const fenetre = principale(cible);
  if (!fenetre) return false;
  for (let i = 0; i < fois; i++) for (const bas of [true, false]) presser(fenetre, laquelle, bas);
  return true;
}

/** Appuie et relâche ce qu'il faut pour que les touches tenues soient celles du masque. */
function tenir(fenetre, moi, masque) {
  moi.carte.forEach((laquelle, i) => {
    const bas = (masque >> i) & 1;
    if (bas !== ((moi.enfonces >> i) & 1)) presser(fenetre, laquelle, !!bas);
  });
  moi.enfonces = masque;
}

const fermerFenetre = (fenetre) => {
  x11.fermer(fenetre);
  return true;
};

module.exports = {
  basEnfonce,
  // Une barre de menus au-dessus du jeu, ici : la bordure appartient au bureau, et part avec l'adoption.
  aBordure: (fenetre) => hauteurAuDessus(fenetre) > 0,
  hauteurAuDessus,
  toutes,
  titre,
  presser,
  avecMaj,
  codeDe: deSigne,
  versWindows,
  reservee,
  tenir,
  fermerFenetre,
  pid,
  principale,
  touche,
  fermer: (cible) => {
    const fenetre = principale(cible);
    return !!fenetre && fermerFenetre(fenetre);
  },
  F4: deSigne(F1 + 3),
  F7: deSigne(F1 + 6),
  F8: deSigne(F1 + 7),
  ...Object.fromEntries([17, 18, 19, 20, 21, 22, 23, 24].map((n) => [`F${n}`, reservee(n)[0]])),
};
