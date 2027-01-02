// Les succès : ce que Cartouche retient de chaque jeu, et ce qui se débloque avec. Rien ne vient
// d'Internet, rien n'est écrit dans le jeu.
const { BOSS } = require("./boss.cjs");
const { avecLimites } = require("./catalogue.cjs");
const { TOUS, famille: familleDe } = require("./rom.cjs");
const { consoleDe, estGameBoy, generation } = require("./familles.cjs");

const HEURE = 3600 * 1000;
const NIVEAUX_IRONMON = ["standard", "ultimate", "kaizo", "survie"];

/** Ce qu'on retient d'un jeu, toutes runs confondues. « marques » : ce qui est arrivé au moins une fois. */
const vide = () => ({ runs: {}, especes: [], niveau: 0, badges: [], finales: [], victoires: 0, marques: [] });

const porte = (marque) => (f) => (f.marques.includes(marque) ? 1 : 0);
const especes = (f) => f.especes.length;
const victoires = (f) => f.victoires;
const temps = (f) => Object.values(f.runs).reduce((s, r) => s + r.temps, 0);
const heures = (f) => Math.floor(temps(f) / HEURE);
const hasards = (f) => Object.values(f.runs).filter((r) => r.hasard).length;

/**
 * Numéro (à ne jamais changer : il sert à retrouver ceux déjà débloqués), rang, titre, ce qu'il faut
 * faire, combien de fois, et où on en est.
 */
const COMMUNS = {
  Équipe: [
    ["premier", "bronze", "Premier partenaire", "Reçois ton premier Pokémon.", 1, especes],
    ["complet", "bronze", "Au complet", "Aie six Pokémon dans ton équipe.", 1, porte("complet")],
    ["evolution", "bronze", "Métamorphose", "Fais évoluer un Pokémon.", 1, porte("evolution")],
    ["especes-10", "bronze", "Petite bande", "Aie eu 10 espèces dans ton équipe.", 10, especes],
    ["especes-50", "argent", "Grande famille", "Aie eu 50 espèces dans ton équipe.", 50, especes],
    ["especes-150", "or", "Collection", "Aie eu 150 espèces dans ton équipe.", 150, especes],
    ["niveau-50", "argent", "À mi-chemin", "Monte un Pokémon au niveau 50.", 50, (f) => f.niveau],
    ["niveau-100", "or", "Au sommet", "Monte un Pokémon au niveau 100.", 100, (f) => f.niveau],
    ["legendaire", "argent", "Légende", "Aie un Pokémon légendaire dans ton équipe.", 1, porte("legendaire")],
    ["shiny", "or", "Quelle chance", "Aie un shiny dans ton équipe, au taux d'origine.", 1, porte("shiny")],
  ],
  Combats: [
    ["victoires-10", "bronze", "Échauffement", "Bats 10 dresseurs.", 10, victoires],
    ["victoires-50", "argent", "Bonne habitude", "Bats 50 dresseurs.", 50, victoires],
    ["victoires-200", "or", "Vétéran", "Bats 200 dresseurs.", 200, victoires],
    [
      "goliath",
      "argent",
      "David et Goliath",
      "Bats un dresseur qui a 10 niveaux de plus que toi.",
      1,
      porte("goliath"),
    ],
    [
      "souffle",
      "argent",
      "Sur le fil",
      "Bats un dresseur avec un seul Pokémon debout, à 10 % de ses PV.",
      1,
      porte("souffle"),
    ],
    [
      "seul",
      "argent",
      "Seul contre tous",
      "Avec un seul Pokémon, bats un dresseur qui en a cinq.",
      1,
      porte("seul"),
    ],
  ],
  Runs: [
    ["temps-10", "bronze", "Mordu", "Joue 10 heures.", 10, heures],
    ["temps-50", "argent", "Accro", "Joue 50 heures.", 50, heures],
    ["runs-1", "bronze", "Tout est possible", "Joue une run randomisée.", 1, hasards],
    ["runs-10", "bronze", "Encore une", "Joue 10 runs randomisées.", 10, hasards],
    ["runs-50", "argent", "Cette fois c'est la bonne", "Joue 50 runs randomisées.", 50, hasards],
    ["runs-200", "or", "Jamais assez", "Joue 200 runs randomisées.", 200, hasards],
    ["ligue-hasard", "or", "Maître du hasard", "Termine la Ligue en randomisé.", 1, porte("ligue-hasard")],
    [
      "ligue-limites",
      "or",
      "Dans les limites",
      "Termine la Ligue avec les limites de niveau.",
      1,
      porte("ligue-limites"),
    ],
    ["ligue-sans-mort", "or", "Tous vivants", "Termine la Ligue sans une mort.", 1, porte("ligue-sans-mort")],
    ["ironmon-badge", "argent", "Premier pas", "Bats le premier boss en IronMon.", 1, porte("ironmon-badge")],
    ["ironmon-standard", "or", "IronMon", "Termine une run IronMon.", 1, porte("ironmon-standard")],
    [
      "ironmon-ultimate",
      "platine",
      "IronMon Ultimate",
      "Termine une run Ultimate.",
      1,
      porte("ironmon-ultimate"),
    ],
    ["ironmon-kaizo", "platine", "IronMon Kaizo", "Termine une run Kaizo.", 1, porte("ironmon-kaizo")],
    [
      "ironmon-survie",
      "platine",
      "IronMon Survival",
      "Termine une run Survival.",
      1,
      porte("ironmon-survie"),
    ],
  ],
};

const tous = (faits) => Object.entries(faits).map(([cle, f]) => ({ cle, f }));
const hacks = new Set(TOUS.filter((j) => j.hack).map((j) => j.cle));
const ligues = (faits) => tous(faits).filter(({ cle, f }) => !hacks.has(cle) && f.finales[0]).length;
const badges = (faits) => tous(faits).reduce((s, { f }) => s + f.badges.filter(Boolean).length, 0);
const JEUX = TOUS.filter((j) => !j.hack).length;

/** Ceux qui comptent tous les jeux ensemble. */
const GLOBAUX = [
  [
    "consoles",
    "bronze",
    "Trois consoles",
    "Joue sur trois consoles différentes.",
    3,
    (x) =>
      new Set(
        tous(x)
          .filter(({ f }) => temps(f) > 0)
          .map(({ cle }) => consoleDe(TOUS.find((j) => j.cle === cle)?.famille)),
      ).size,
  ],
  ["badges-50", "argent", "Boîte à badges", "Gagne 50 badges.", 50, badges],
  ["badges-150", "or", "Vitrine pleine", "Gagne 150 badges.", 150, badges],
  [
    "heures-100",
    "argent",
    "Cent heures",
    "Joue 100 heures.",
    100,
    (x) => Math.floor(tous(x).reduce((s, { f }) => s + temps(f), 0) / HEURE),
  ],
  [
    "especes-300",
    "or",
    "Encyclopédie",
    "Aie eu 300 espèces dans ton équipe.",
    300,
    (x) => new Set(tous(x).flatMap(({ f }) => f.especes)).size,
  ],
  [
    "shiny-5",
    "or",
    "Bonne étoile",
    "Aie un shiny dans 5 jeux, au taux d'origine.",
    5,
    (x) => tous(x).filter(({ f }) => f.marques.includes("shiny")).length,
  ],
  ["ligues-3", "argent", "Tour des Ligues", "Termine la Ligue de 3 jeux.", 3, ligues],
  ["ligues-10", "or", "Collection de titres", "Termine la Ligue de 10 jeux.", 10, ligues],
  ["ligues-tous", "platine", "Maître absolu", "Termine la Ligue de tous les jeux.", JEUX, ligues],
];

const lire = (groupe, l) =>
  l.map(([id, rang, titre, texte, but, ou]) => ({ id, groupe, rang, titre, texte: [texte], but, ou }));

/**
 * Un succès par boss du jeu. Les badges prouvent les arènes ; le Maître et les boss sans badge se
 * reconnaissent à leur équipe.
 */
function deBoss(famille) {
  let badge = 0;
  let finale = 0;
  const arenes = BOSS[famille].length;
  return BOSS[famille].map((champion, i) => {
    const trophee = {
      id: `boss-${i}`,
      groupe: "Aventure",
      titre: champion.nom,
      texte: champion.lieu,
      but: 1,
    };
    const lieu = champion.lieu[0];
    if (["Ligue", "Site Météore", "Mont Argenté", "Dernier combat"].includes(lieu)) {
      const n = finale++;
      return { ...trophee, rang: n ? "platine" : "or", ou: (f) => (f.finales[n] ? 1 : 0) };
    }
    if (lieu === "Kanto")
      return {
        ...trophee,
        rang: "or",
        titre: "Les badges de Kanto",
        texte: ["Gagne les 8 badges de Kanto."],
        but: 8,
        ou: (f) => f.badges.slice(8, 16).filter(Boolean).length,
      };
    // Ultra-Necrozma ne donne rien : l'épreuve d'après prouve qu'il est battu.
    const n = lieu === "Tour" ? badge : badge++;
    return { ...trophee, rang: i < arenes / 2 ? "bronze" : "argent", ou: (f) => (f.badges[n] ? 1 : 0) };
  });
}

/** Ce qu'un jeu Game Boy ne permet pas : IronMon commence à la génération 3, les shiny à la 2. */
const possible = (famille, { id }) =>
  !(estGameBoy(famille) && id.startsWith("ironmon")) && !(generation(famille) === 1 && id === "shiny");

const cache = {};
const duJeu = (famille) =>
  (cache[famille] ??= [
    ...deBoss(famille),
    ...Object.entries(COMMUNS).flatMap(([groupe, l]) => lire(groupe, l)),
  ].filter((trophee) => possible(famille, trophee)));
const DE_TOUS = lire("Tous les jeux", GLOBAUX);

const poser = (l, x) => !l.includes(x) && !!l.push(x);
const tri = (l) =>
  l
    .map(([e, n]) => `${e}:${n}`)
    .sort()
    .join();

/**
 * Quel combat final est-ce ? « finales » : pour chacun, les équipes possibles du dresseur dans cette
 * run.
 */
const finaleDe = (eux, finales) => {
  const cle = tri(eux.map((p) => [p.espece, p.niveau]));
  return (finales ?? []).findIndex((l) => l.some((e) => e.length > 0 && tri(e) === cle));
};

/** Les runs elles-mêmes : temps joué, randomisée ou non. Une run supprimée garde ce qu'elle a apporté. */
function compterRun(faits, run) {
  if (!run.temps) return false;
  const avant = faits.runs[run.id];
  if (avant && avant.temps >= run.temps) return false;
  faits.runs[run.id] = { temps: run.temps, hasard: !!run.options };
  return true;
}

/** Ce qu'une run d'avant les succès permet encore de savoir. */
function rattraper(faits, run) {
  if (!run.temps) return;
  compterRun(faits, run);
  faits.niveau = Math.max(faits.niveau, run.meneur?.niveau ?? 0);
  // Le dernier combat d'une run perdue n'est pas une victoire.
  faits.victoires += Math.max(0, (run.dresseurs ?? 0) - (run.finie ? 1 : 0));
}

function gagner(faits, { run, combat, finales }) {
  const miens = combat.moi;
  const debout = miens.filter((p) => p.pv > 0);
  faits.victoires++;
  const haut = (l) => Math.max(...l.map((p) => p.niveau));
  if (haut(combat.eux) >= haut(miens) + 10) poser(faits.marques, "goliath");
  if (debout.length === 1 && debout[0].pv <= debout[0].pvMax / 10) poser(faits.marques, "souffle");
  if (miens.length === 1 && combat.eux.length >= 5) poser(faits.marques, "seul");
  const finale = finaleDe(combat.eux, finales);
  if (finale < 0) return;
  faits.finales[finale] = true;
  if (finale || !run.options) return;
  poser(faits.marques, "ligue-hasard");
  if (avecLimites(run.options, familleDe(run.jeu))) poser(faits.marques, "ligue-limites");
  if (!run.morts) poser(faits.marques, "ligue-sans-mort");
  // Chaque niveau d'IronMon reprend les règles des précédents.
  if (!run.finie)
    for (const x of NIVEAUX_IRONMON.slice(0, NIVEAUX_IRONMON.indexOf(run.options.ironmon) + 1))
      poser(faits.marques, `ironmon-${x}`);
}

/**
 * Une lecture du jeu. « souvenir » : ce qui a été vu dans cette partie. Rend vrai si quelque chose de
 * nouveau est retenu.
 */
function observer(faits, { run, equipe, combat, sauvage, badges: pris, donnees, seuil }, souvenir) {
  const avant = JSON.stringify([
    faits.especes.length,
    faits.niveau,
    faits.badges,
    faits.finales,
    faits.victoires,
    faits.marques,
  ]);
  const miens = equipe.filter((p) => !p.oeuf);
  souvenir.especes ??= new Map();
  for (const pokemon of miens) {
    poser(faits.especes, pokemon.espece);
    faits.niveau = Math.max(faits.niveau, pokemon.niveau);
    if (pokemon.eclat < seuil) poser(faits.marques, "shiny");
    if (donnees.especes[pokemon.espece]?.l) poser(faits.marques, "legendaire");
    if ((souvenir.especes.get(pokemon.pid) ?? pokemon.espece) !== pokemon.espece)
      poser(faits.marques, "evolution");
    souvenir.especes.set(pokemon.pid, pokemon.espece);
  }
  if (miens.length === 6) poser(faits.marques, "complet");
  pris?.forEach((x, i) => {
    if (x) faits.badges[i] = true;
  });
  if (pris?.some(Boolean) && !run.finie && NIVEAUX_IRONMON.includes(run.options?.ironmon))
    poser(faits.marques, "ironmon-badge");
  if (combat) {
    // La victoire est le moment où le dernier adversaire tombe. Une lecture ratée au milieu n'y change
    // rien.
    const tient = combat.eux.some((p) => p.pv > 0);
    const moi = combat.moi.filter((_, i) => !equipe[i]?.oeuf);
    if (souvenir.tenait && !tient && !sauvage && moi.some((p) => p.pv > 0))
      gagner(faits, { run, combat: { ...combat, moi }, finales: donnees.finales });
    souvenir.tenait = tient;
  }
  return (
    JSON.stringify([
      faits.especes.length,
      faits.niveau,
      faits.badges,
      faits.finales,
      faits.victoires,
      faits.marques,
    ]) !== avant
  );
}

const etatDe = (defs, faits) => defs.map((d) => ({ ...d, fait: Math.min(d.but, d.ou(faits)) }));

/**
 * Équipes des boss finaux d'une run faite avant la 1.14.0, retrouvées dans son journal. Le journal les
 * nomme en anglais.
 */
function finalesDuJournal(texte, donnees, demande) {
  const debut = texte.indexOf("{TRPK} )");
  if (debut < 0) return null;
  const fin = texte.indexOf("\n( ", debut);
  const section = texte.slice(debut, fin < 0 ? undefined : fin);
  const numeros = new Map(
    Object.entries(donnees.especes)
      .filter(([k]) => !k.includes("-"))
      .map(([k, e]) => [e.n[1].toLowerCase(), Number(k)]),
  );
  const equipe = (id) => {
    const ligne = section.match(new RegExp(`^#${id} \\(.*\\)(?:@\\w+)? - (.+)$`, "m"))?.[1];
    if (!ligne) return [];
    const pokemons = ligne.split(", ").map((x) => {
      const [, nom, niveau] = x.trim().match(/^(.+?)(?:@.+)? Lv(\d+)/) ?? [];
      // « Kyurem-Black » : une forme de Kyurem.
      let recherche = nom?.toLowerCase() ?? "";
      while (!numeros.has(recherche) && recherche.includes("-"))
        recherche = recherche.slice(0, recherche.lastIndexOf("-"));
      return [numeros.get(recherche), Number(niveau)];
    });
    return pokemons.every(([e, n]) => e && n) ? pokemons : [];
  };
  return demande.map((ids) => ids.map(equipe));
}

module.exports = {
  vide,
  duJeu,
  DE_TOUS,
  COMMUNS,
  GLOBAUX,
  observer,
  rattraper,
  compterRun,
  finaleDe,
  finalesDuJournal,
  etatDe,
};
