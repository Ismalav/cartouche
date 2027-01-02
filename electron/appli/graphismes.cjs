// L'image de chaque jeu : résolution, lissage et contours. Par défaut, celle de la console.
const { rendusDs } = require("../lib/carte.cjs");
const { Souci } = require("../lib/util.cjs");
const { enregistrer, enregistres } = require("./reglages.cjs");

const ORIGINE = { nettete: 1, filtre: "aucun", contours: 0 };

const PERMIS = {
  nettete: [1, 2, 3, 4, 6, 8],
  filtre: ["aucun", "bicubique", "scaleforce", "xbrz", "mmpx"],
  contours: [0, 2, 4, 8],
};

/**
 * Un lissage retiré depuis (Anime4K faisait planter Azahar) redevient celui d'origine. « dessin » : le rendu
 * d'un jeu DS, absent tant que le joueur n'a rien choisi ou si ce système ne l'a pas.
 */
function graphismesDe(cle, possibles = rendusDs) {
  const graphismes = { ...ORIGINE, ...enregistres().graphismes?.[cle] };
  if (!possibles.includes(graphismes.dessin)) delete graphismes.dessin;
  return PERMIS.filtre.includes(graphismes.filtre) ? graphismes : { ...graphismes, filtre: ORIGINE.filtre };
}

/** « choix » : un ou plusieurs de ces réglages. Ils servent au prochain lancement du jeu. */
function reglerGraphismes(cle, choix, possibles = rendusDs) {
  const permis = { ...PERMIS, dessin: possibles };
  for (const [k, v] of Object.entries(choix))
    if (!permis[k]?.includes(v)) throw new Souci("Ce réglage n'existe pas.");
  enregistrer({
    graphismes: { ...enregistres().graphismes, [cle]: { ...graphismesDe(cle, possibles), ...choix } },
  });
}

module.exports = { graphismesDe, reglerGraphismes };
