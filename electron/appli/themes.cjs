// Les thèmes CSS du joueur, côté application : lesquels sont actifs, et la porte de sortie.
const themes = require("../lib/themes.cjs");
const { enregistrer, reglages } = require("./reglages.cjs");

/** Le thème allumé d'office dans cette version. Avec null, le thème de base revient. */
const THEME_DU_MOMENT = null;

const sien = (fichier) => reglages().themesCss.includes(fichier);

const pourLaPage = () => themes.lister().map((theme) => ({ ...theme, actif: sien(theme.fichier) }));

/** Le dernier allumé passe par-dessus les autres. */
function allumer(fichier, oui) {
  themes.cheminDe(fichier);
  const autres = reglages().themesCss.filter((x) => x !== fichier);
  enregistrer({ themesCss: oui ? [...autres, fichier] : autres });
}

/** Un thème peut rendre l'écran illisible : ce raccourci marche sans rien voir. Renvoie vrai si c'est coupé. */
function couper() {
  const { themesCss, themesCssCoupes } = reglages();
  const coupes = themesCss.length > 0;
  enregistrer(
    coupes
      ? { themesCss: [], themesCssCoupes: themesCss }
      : { themesCss: themesCssCoupes, themesCssCoupes: [] },
  );
  return coupes;
}

/** Une seule fois par thème : l'ancien s'éteint, le nouveau s'allume. */
function poserThemeDuMoment(voulu = THEME_DU_MOMENT) {
  const { themeDuMoment: ancien } = reglages();
  if (ancien === voulu) return;
  const presents = themes.lister().map(({ fichier }) => fichier);
  if (presents.includes(ancien)) allumer(ancien, false);
  if (voulu) allumer(presents.includes(voulu) ? voulu : themes.ajouterExemple(), true);
  enregistrer({ themeDuMoment: voulu });
}

module.exports = { allumer, couper, poserThemeDuMoment, pourLaPage };
