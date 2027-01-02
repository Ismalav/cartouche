// Touches du jeu : liste, valeurs de départ, noms et règles. Partagé avec l'interface, sans dépendance à
// Node.
// Clavier : numéros de touches de Qt. Une lettre vaut son caractère majuscule, comme dans Azahar.
const lettre = (c) => c.charCodeAt(0);

const SPECIALES = {
  ArrowUp: [16777235, "Flèche haut"],
  ArrowDown: [16777237, "Flèche bas"],
  ArrowLeft: [16777234, "Flèche gauche"],
  ArrowRight: [16777236, "Flèche droite"],
  Enter: [16777220, "Entrée"],
  NumpadEnter: [16777221, "Entrée (pavé)"],
  Backspace: [16777219, "Retour arrière"],
  Shift: [16777248, "Maj"],
  Control: [16777249, "Ctrl"],
  CapsLock: [16777252, "Verr. Maj"],
  Insert: [16777222, "Inser"],
  Delete: [16777223, "Suppr"],
  Home: [16777232, "Début"],
  End: [16777233, "Fin"],
  PageUp: [16777238, "Page haut"],
  PageDown: [16777239, "Page bas"],
  " ": [32, "Espace"],
};

const NOMS = new Map(Object.values(SPECIALES));
const nomClavier = (code) => NOMS.get(code) ?? String.fromCharCode(code);

/**
 * Numéro Qt d'un appui, ou null si la touche ne peut pas servir au jeu (F1 à F12, Échap, Tab, Alt,
 * Windows, accents seuls).
 */
function codeClavier({ key, code }) {
  if (key === "Enter" && code === "NumpadEnter") return SPECIALES.NumpadEnter[0];
  if (Object.hasOwn(SPECIALES, key)) return SPECIALES[key][0];
  if (key.length !== 1) return null;
  const m = key.toUpperCase();
  return m.length === 1 && lettre(m) < 256 ? lettre(m) : null;
}

// Manette : boutons de la disposition « standard » du navigateur, par position.
const BOUTONS_COMMUNS = [
  "Clic stick gauche",
  "Clic stick droit",
  "Croix haut",
  "Croix bas",
  "Croix gauche",
  "Croix droite",
];

const NOMS_MANETTE = {
  xbox: ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "Select", "Start", ...BOUTONS_COMMUNS],
  playstation: [
    "×",
    "Rond",
    "Carré",
    "Triangle",
    "L1",
    "R1",
    "L2",
    "R2",
    "Share",
    "Options",
    ...BOUTONS_COMMUNS,
  ],
  nintendo: ["B", "A", "Y", "X", "L", "R", "ZL", "ZR", "-", "+", ...BOUTONS_COMMUNS],
};

const nomManette = (n, marque = "xbox") => NOMS_MANETTE[marque][n];

/** Le navigateur donne le numéro du fabricant dans le nom de la manette. */
function marqueManette(nom) {
  if (/054c|playstation|dualshock|dualsense/i.test(nom)) return "playstation";
  if (/057e|nintendo|joy-con/i.test(nom)) return "nintendo";
  return "xbox";
}

/** Chez Nintendo, le bouton qui valide est à droite. Partout ailleurs, il est en bas. */
const boutonsMenu = (marque) =>
  marque === "nintendo" ? { valider: 1, retour: 0 } : { valider: 0, retour: 1 };

const GROUPES = [
  {
    nom: "Se déplacer",
    clavierSeul: true,
    touches: [
      ["pad_haut", "Haut", 16777235],
      ["pad_bas", "Bas", 16777237],
      ["pad_gauche", "Gauche", 16777234],
      ["pad_droite", "Droite", 16777236],
      ["pad_lent", "Marcher doucement", 16777248],
    ],
  },
  {
    nom: "Boutons",
    touches: [
      ["button_a", "A", lettre("D"), 1],
      ["button_b", "B", lettre("S"), 0],
      ["button_x", "X", lettre("Z"), 3],
      ["button_y", "Y", lettre("Q"), 2],
      ["button_l", "L", lettre("A"), 4],
      ["button_r", "R", lettre("E"), 5],
      ["button_zl", "ZL", lettre("W"), 6],
      ["button_zr", "ZR", lettre("C"), 7],
      ["button_start", "Start", 16777220, 9],
      ["button_select", "Select", 16777219, 8],
    ],
  },
  {
    nom: "Croix",
    croix: true,
    touches: [
      ["button_up", "Haut", lettre("I"), 12],
      ["button_down", "Bas", lettre("K"), 13],
      ["button_left", "Gauche", lettre("J"), 14],
      ["button_right", "Droite", lettre("L"), 15],
    ],
  },
  {
    nom: "Petit stick C",
    clavierSeul: true,
    touches: [
      ["c_haut", "Haut", lettre("T")],
      ["c_bas", "Bas", lettre("G")],
      ["c_gauche", "Gauche", lettre("F")],
      ["c_droite", "Droite", lettre("H")],
    ],
  },
];

const DEPLACER = [
  ["gauche", "Stick gauche"],
  ["droit", "Stick droit"],
  ["croix", "Croix"],
];

const DEPART = {
  clavier: Object.fromEntries(GROUPES.flatMap((g) => g.touches.map(([id, , c]) => [id, c]))),
  manette: Object.fromEntries(
    GROUPES.filter((g) => !g.clavierSeul).flatMap((g) => g.touches.map(([id, , , b]) => [id, b])),
  ),
  deplacer: "gauche",
};

const permise = (mode, v) =>
  Number.isInteger(v) && (mode === "manette" ? v >= 0 && v < 16 : NOMS.has(v) || (v > 32 && v < 256));

/**
 * Donne une touche à une action. Si elle servait déjà, les deux actions échangent : aucune ne reste sans
 * touche.
 */
function changer(carte, id, valeur) {
  const autre = Object.keys(carte).find((k) => k !== id && carte[k] === valeur);
  return { ...carte, [id]: valeur, ...(autre ? { [autre]: carte[id] } : {}) };
}

/** La croix sert à marcher : ses quatre directions ne peuvent plus servir de boutons. */
const CROIX = ["button_up", "button_down", "button_left", "button_right"];

function deplacerAvec(t, valeur) {
  return {
    ...t,
    deplacer: valeur,
    manette: valeur === "croix" ? CROIX.reduce((m, id, i) => changer(m, id, 12 + i), t.manette) : t.manette,
  };
}

/** Reprend ce qui est lisible, le reste revient aux touches de départ. */
function completer(t) {
  const parAppareil = (mode) => {
    const depart = DEPART[mode];
    const manette = Object.fromEntries(
      Object.keys(depart).map((k) => [k, permise(mode, t?.[mode]?.[k]) ? t[mode][k] : depart[k]]),
    );
    return new Set(Object.values(manette)).size === Object.keys(manette).length ? manette : depart;
  };
  const lu = {
    clavier: parAppareil("clavier"),
    manette: parAppareil("manette"),
    deplacer: DEPLACER.some(([v]) => v === t?.deplacer) ? t.deplacer : "gauche",
  };
  return lu.deplacer === "croix" ? deplacerAvec(lu, "croix") : lu;
}

/**
 * Les touches d'une DS : son nom dans melonDS, la touche du clavier et le bouton de manette réglés ici.
 * Leur rang est leur bit dans le masque envoyé au jeu.
 */
const BOUTONS_DS = [
  ["A", "button_a"],
  ["B", "button_b"],
  ["X", "button_x"],
  ["Y", "button_y"],
  ["L", "button_l"],
  ["R", "button_r"],
  ["Start", "button_start"],
  ["Select", "button_select"],
  ["Up", "button_up", "pad_haut"],
  ["Down", "button_down", "pad_bas"],
  ["Left", "button_left", "pad_gauche"],
  ["Right", "button_right", "pad_droite"],
].map(([nom, manette, clavier]) => ({ nom, manette, clavier: clavier ?? manette }));

/** Ce que la manette tient appuyé, pour la DS. La croix et le stick choisi marchent tous les deux. */
function masqueDs(appuis, axes, { manette, deplacer }) {
  const premierAxe = deplacer === "droit" ? 2 : 0;
  const x = axes[premierAxe] ?? 0;
  const y = axes[premierAxe + 1] ?? 0;
  const stick = { Up: y < -0.5, Down: y > 0.5, Left: x < -0.5, Right: x > 0.5 };
  return BOUTONS_DS.reduce((m, t, i) => (appuis[manette[t.manette]] || stick[t.nom] ? m | (1 << i) : m), 0);
}

const TOUTES_3DS = GROUPES.flatMap((g) => g.touches.map(([id]) => id));
/** À partir de là, le stick est penché ; au-delà du second seuil, il l'est à fond. */
const PENCHE = 0.3;
const A_FOND = 0.75;

/** Ce que la manette tient appuyé, pour une 3DS lancée au clavier. Mêmes rôles que dans qtconfig.cjs. */
function masque3ds(appuis, axes, { manette, deplacer }) {
  const tenues = new Set(Object.keys(manette).filter((id) => appuis[manette[id]]));
  const stick = (direction, noms, seuil = 0.5) => {
    const x = axes[direction] ?? 0;
    const y = axes[direction + 1] ?? 0;
    [y < -seuil, y > seuil, x < -seuil, x > seuil].forEach((oui, i) => oui && tenues.add(noms[i]));
  };
  const pad = ["pad_haut", "pad_bas", "pad_gauche", "pad_droite"];
  const camera = ["c_haut", "c_bas", "c_gauche", "c_droite"];
  if (deplacer === "croix") {
    CROIX.forEach((id, i) => {
      tenues.delete(id);
      if (appuis[12 + i]) tenues.add(pad[i]);
    });
    stick(0, CROIX);
  } else {
    const axe = deplacer === "droit" ? 2 : 0;
    const force = Math.hypot(axes[axe] ?? 0, axes[axe + 1] ?? 0);
    const seuil = force < A_FOND ? PENCHE : 0.5;
    stick(axe, pad, seuil);
    if (force < A_FOND && pad.some((id) => tenues.has(id))) tenues.add("pad_lent");
  }
  stick(deplacer === "droit" ? 0 : 2, camera);
  return TOUTES_3DS.reduce((m, id, i) => (tenues.has(id) ? m | (1 << i) : m), 0);
}

const SEUL_3DS = ["button_zl", "button_zr", "pad_lent"];

module.exports = {
  DS: BOUTONS_DS,
  masqueDs,
  TOUTES_3DS,
  masque3ds,
  SEUL_3DS,
  NOMS,
  GROUPES,
  DEPLACER,
  DEPART,
  CROIX,
  codeClavier,
  nomClavier,
  nomManette,
  NOMS_MANETTE,
  marqueManette,
  boutonsMenu,
  changer,
  deplacerAvec,
  completer,
};
