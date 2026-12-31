// Les couleurs choisies par le joueur : à partir de trois choix, toutes celles d'un thème, toujours lisibles.
// Les calculs se font en OKLCH, où une même clarté se voit pareil dans toutes les teintes.

/** « clarte » : le fond le plus sombre et le plus lumineux que le dessin du thème supporte. */
const THEMES = {
  nuit: { accent: "#a488ff", fond: "#a488ff", lumiere: 0, clarte: [0, 0.42], sombre: true },
  pixel: { accent: "#ff9fd2", fond: "#8d4579", lumiere: 45, clarte: [0.06, 0.46], sombre: true },
  console: { accent: "#0b8fb0", fond: "#7d8ea6", lumiere: 85, clarte: [0.68, 1], sombre: false },
};

const NUANCES = [
  "#a488ff",
  "#5b8cff",
  "#19b3d6",
  "#2fbf8f",
  "#7fbf2f",
  "#f0b429",
  "#ff8a3d",
  "#f0524f",
  "#ff7ac0",
];
const NEUTRE = "#8a8a8a";

const LISIBLE = 4.5;
const VISIBLE = 3.2;
const COULEUR_FOND = 0.075;

const lineaire = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gamma = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const canaux = (hexa) => [1, 3, 5].map((i) => lineaire(parseInt(hexa.slice(i, i + 2), 16) / 255));

function versOklch(hexa) {
  const [r, v, b] = canaux(hexa);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * v + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * v + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * v + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const d = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return {
    clarte: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    force: Math.hypot(a, d),
    teinte: Math.atan2(d, a),
  };
}

function versCanaux({ clarte, force, teinte }) {
  const [a, d] = [force * Math.cos(teinte), force * Math.sin(teinte)];
  const l = (clarte + 0.3963377774 * a + 0.2158037573 * d) ** 3;
  const m = (clarte - 0.1055613458 * a - 0.0638541728 * d) ** 3;
  const s = (clarte - 0.0894841775 * a - 1.291485548 * d) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** Une couleur que l'écran ne sait pas montrer perd de sa force, pas sa teinte. */
function versHexa(couleur) {
  let { force } = couleur;
  let rvb = versCanaux(couleur);
  while (force > 0 && rvb.some((c) => c < -0.0005 || c > 1.0005)) {
    force = Math.max(0, force - 0.005);
    rvb = versCanaux({ ...couleur, force });
  }
  return (
    "#" +
    rvb
      .map((c) => Math.round(gamma(Math.min(1, Math.max(0, c))) * 255))
      .map((c) => c.toString(16).padStart(2, "0"))
      .join("")
  );
}

const luminance = (hexa) => {
  const [r, v, b] = canaux(hexa);
  return 0.2126 * r + 0.7152 * v + 0.0722 * b;
};

function contraste(a, b) {
  const [fonce, clair] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (clair + 0.05) / (fonce + 0.05);
}

/** Éloigne une couleur du fond jusqu'à ce qu'elle s'y lise. */
function lisible(couleur, fond, voulu, sombre) {
  const { clarte: limite } = versOklch(fond);
  let clarte = sombre ? Math.max(couleur.clarte, limite) : Math.min(couleur.clarte, limite);
  let hexa = versHexa({ ...couleur, clarte });
  while (contraste(hexa, fond) < voulu && (sombre ? clarte < 1 : clarte > 0)) {
    clarte = Math.min(1, Math.max(0, clarte + (sombre ? 0.01 : -0.01)));
    hexa = versHexa({ ...couleur, clarte });
  }
  return hexa;
}

const estCouleur = (valeur) => typeof valeur === "string" && /^#[0-9a-f]{6}$/i.test(valeur);
const estPourcent = (valeur) => Number.isInteger(valeur) && valeur >= 0 && valeur <= 100;

/** Les choix du joueur pour un thème, complétés par ceux d'origine. */
function choisies(theme, couleurs) {
  const { accent, fond, lumiere } = THEMES[theme];
  const siennes = couleurs?.[theme] ?? {};
  return {
    accent: estCouleur(siennes.accent) ? siennes.accent : accent,
    fond: estCouleur(siennes.fond) ? siennes.fond : fond,
    lumiere: estPourcent(siennes.lumiere) ? siennes.lumiere : lumiere,
  };
}

const memes = (theme, choix) =>
  ["accent", "fond", "lumiere"].every((cle) => choix[cle] === THEMES[theme][cle]);

/** Les couleurs à garder dans les réglages. Celles d'origine ne sont pas écrites. */
function changer(couleurs, theme, changes) {
  const { [theme]: anciennes, ...autres } = couleurs ?? {};
  const choix = choisies(theme, { [theme]: { ...anciennes, ...changes } });
  return memes(theme, choix) ? autres : { ...autres, [theme]: choix };
}

/** Les variables de style du thème, ou null pour garder ses couleurs d'origine. */
function palette(theme, couleurs) {
  if (!couleurs?.[theme]) return null;
  const { clarte: bornes, sombre, accent: accentOrigine } = THEMES[theme];
  const choix = choisies(theme, couleurs);
  const base = versOklch(choix.fond);
  const clarte = bornes[0] + ((bornes[1] - bornes[0]) * choix.lumiere) / 100;
  const nuance = (ecart, force = 1) =>
    versHexa({
      clarte: Math.min(1, Math.max(0, clarte + ecart)),
      force: Math.min(base.force, COULEUR_FOND * (sombre ? 1 : 0.25)) * force,
      teinte: base.teinte,
    });
  const fond = nuance(0);
  const plan = sombre ? nuance(0.09, 1.1) : nuance(0.05, 0.3);
  const pire = sombre ? plan : fond;
  const vif = versOklch(choix.accent);
  const accent = lisible(vif, pire, VISIBLE, sombre);
  const texte = (de, voulu) => lisible({ clarte: de, force: 0.03, teinte: vif.teinte }, pire, voulu, sombre);
  return {
    fond,
    plan,
    clair: sombre ? nuance(0.2, 1.3) : nuance(-0.08),
    texte: texte(sombre ? 0.94 : 0.28, 7),
    doux: texte(sombre ? 0.76 : 0.5, LISIBLE),
    accent,
    anneau: accent,
    halo: accent,
    contour: sombre ? "#ffffff" : accent,
    encre: sombre ? versHexa({ clarte: 0.12, force: 0.03, teinte: vif.teinte }) : "#ffffff",
    trait: sombre ? nuance(0.3, 1.4) : nuance(-0.09),
    coque: theme === "nuit" ? accent : theme === "pixel" ? nuance(0.2, 1.3) : "#3b414b",
    // Les panneaux de la banque.
    "fond-p": fond,
    "papier-p": sombre ? nuance(0.045) : plan,
    "creux-p": sombre ? nuance(0.15, 1.2) : nuance(-0.05),
    "coque-p": sombre ? nuance(0.27, 2) : versHexa({ ...vif, clarte: Math.min(vif.clarte, 0.52) }),
    /** Le décor est dessiné dans la teinte d'origine : elle est tournée d'autant. */
    teinte: `${Math.round(((vif.teinte - versOklch(accentOrigine).teinte) * 180) / Math.PI)}deg`,
    force: vif.force < 0.02 ? "0" : "1",
  };
}

module.exports = { THEMES, NUANCES, NEUTRE, changer, choisies, contraste, palette };
