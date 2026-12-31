// L'image de chaque jeu : résolution, lissage et contours. Par défaut, celle de la console.
const { Souci } = require("../lib/util.cjs");
const { enregistrer, enregistres } = require("./reglages.cjs");

const ORIGINE = { nettete: 1, filtre: "aucun", contours: 0 };

const PERMIS = {
  nettete: [1, 2, 3, 4, 6, 8],
  filtre: ["aucun", "bicubique", "scaleforce", "xbrz", "mmpx"],
  contours: [0, 2, 4, 8],
};

/** Un lissage retiré depuis (Anime4K faisait planter Azahar) redevient celui d'origine. */
function graphismesDe(cle) {
  const graphismes = { ...ORIGINE, ...enregistres().graphismes?.[cle] };
  return PERMIS.filtre.includes(graphismes.filtre) ? graphismes : { ...graphismes, filtre: ORIGINE.filtre };
}

/** « choix » : un ou plusieurs des trois réglages. Ils servent au prochain lancement du jeu. */
function reglerGraphismes(cle, choix) {
  for (const [k, v] of Object.entries(choix))
    if (!PERMIS[k]?.includes(v)) throw new Souci("Ce réglage n'existe pas.");
  enregistrer({
    graphismes: { ...enregistres().graphismes, [cle]: { ...graphismesDe(cle), ...choix } },
  });
}

module.exports = { graphismesDe, reglerGraphismes };
