// Les réglages du joueur, gardés dans reglages.json.
const path = require("path");
const { app } = require("electron");
const chemins = require("../lib/chemins.cjs");
const nouveautes = require("../lib/nouveautes.cjs");
const { lire, ecrire } = require("../lib/util.cjs");

const fReglages = path.join(chemins.base, "reglages.json");

const DEFAUTS = {
  son: true,
  fenetre: false,
  volume: 45,
  theme: "nuit",
  /** Par thème, ce que le joueur a changé : { accent, fond, lumiere }. */
  couleurs: {},
  /** Les fichiers des thèmes CSS allumés, du dessous au dessus. */
  themesCss: [],
  themesCssCoupes: [],
  /** Le dernier thème du moment posé par Cartouche. Il n'est remis qu'une fois : le joueur reste libre. */
  themeDuMoment: null,
  disposition: "large",
  /** « large » : FullDex élargit le jeu, sur un seul écran. */
  affichageDs: "ecrans",
  affichageGba: "origine",
  multiExp: false,
  niveauLimite: false,
  commandes: "auto",
  obs: false,
  discord: true,
  rendu: "auto",
  langue: "auto",
  fiche: true,
  images: "3d",
  favoris: [],
  prereglagesCaches: [],
  ordre: [],
  prevenir: true,
  succes: "son",
  trackerTheme: "classique",
  trackerAdversaire: true,
  trackerEffets: true,
  trackerIcones: true,
  trackerCouleurs: true,
  trackerSoins: "pourcent",
  trackerBadges: true,
  trackerLieu: true,
  trackerNote: true,
  trackerCoup: true,
  trackerTemps: true,
  trackerEquipe: false,
  trackerSexe: false,
  trackerTypes: true,
};

const PERMIS = {
  son: [true, false],
  fenetre: [true, false],
  fiche: [true, false],
  images: ["3d", "2d"],
  theme: ["nuit", "console", "pixel"],
  disposition: ["large", "incruste", "cote", "hybride", "unique"],
  affichageDs: ["ecrans", "large"],
  affichageGba: ["origine", "large"],
  multiExp: [true, false],
  niveauLimite: [true, false],
  commandes: ["auto", "clavier", "manette"],
  obs: [true, false],
  discord: [true, false],
  prevenir: [true, false],
  succes: ["son", "muet", "non"],
  trackerTheme: ["classique", "violet", "clair"],
  trackerAdversaire: [true, false],
  trackerEffets: [true, false],
  trackerIcones: [true, false],
  trackerCouleurs: [true, false],
  trackerSoins: ["pourcent", "pv"],
  trackerBadges: [true, false],
  trackerLieu: [true, false],
  trackerNote: [true, false],
  trackerCoup: [true, false],
  trackerTemps: [true, false],
  trackerEquipe: [true, false],
  trackerSexe: [true, false],
  trackerTypes: [true, false],
  rendu: ["auto", "vulkan", "opengl"],
  langue: ["auto", "fr", "en"],
};

/** De 0 à 100. Avant la 1.17.0, il n'y avait que trois niveaux. */
const ANCIENS_VOLUMES = { faible: 20, moyen: 45, fort: 100 };
const estVolume = (valeur) => Number.isInteger(valeur) && valeur >= 0 && valeur <= 100;

const estPermis = (cle, valeur) => (cle === "volume" ? estVolume(valeur) : !!PERMIS[cle]?.includes(valeur));

const FONDS = ["auto", "image", "partie", "perso", "dessin"];

/** Ce qui est écrit dans le fichier, complété par les valeurs de départ. */
function enregistres() {
  const choisis = { ...DEFAUTS, ...lire(fReglages, {}) };
  const volume = ANCIENS_VOLUMES[choisis.volume] ?? choisis.volume;
  return { ...choisis, volume: estVolume(volume) ? volume : DEFAUTS.volume };
}

const enregistrer = (changes) => ecrire(fReglages, { ...enregistres(), ...changes });

const reglages = () => ({
  ...enregistres(),
  ...(process.env.CARTOUCHE_MUET ? { son: false } : {}),
});

/** « auto » : le français si Windows est en français, l'anglais partout ailleurs. */
const langueVoulue = () => {
  const l = reglages().langue;
  return l !== "auto" ? l : /^fr\b/i.test(app.getPreferredSystemLanguages()[0] ?? "") ? "fr" : "en";
};

const nouveautesNonLues = () => nouveautes.nonLues(reglages().versionLue, app.getVersion(), langueVoulue());

const dossierCaptures = () => path.join(app.getPath("pictures"), "Cartouche");

module.exports = {
  PERMIS,
  estPermis,
  FONDS,
  enregistres,
  enregistrer,
  reglages,
  langueVoulue,
  nouveautesNonLues,
  dossierCaptures,
};
