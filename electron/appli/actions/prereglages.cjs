const { clipboard } = require("electron");
const codes = require("../../lib/codes.cjs");
const options = require("../../lib/options.cjs");
const prereglages = require("../../lib/prereglages.cjs");
const { enregistrer, reglages } = require("../reglages.cjs");
const { puisPousser } = require("./envoi.cjs");

const LONGUEUR_MAX = 5000;

const memesOptions = (a, b) => options.TOUTES.every(({ id }) => a[id] === b[id]);

const montrer = (id) =>
  enregistrer({ prereglagesCaches: reglages().prereglagesCaches.filter((cache) => cache !== id) });

/** Un préréglage fourni ne s'efface pas vraiment : il est caché, pour pouvoir le remettre. */
function supprimer(id) {
  prereglages.supprimer(id);
  if (Object.hasOwn(prereglages.FOURNIS, id))
    enregistrer({ prereglagesCaches: [...new Set([...reglages().prereglagesCaches, id])] });
}

/** Un code qui donne un préréglage fourni ne crée pas de copie. */
function lireCode(texte) {
  const lu = codes.lireCode(texte);
  const fourni = Object.keys(options.PREREGLAGES).find((id) =>
    memesOptions(options.PREREGLAGES[id], lu.options),
  );
  if (fourni) montrer(fourni);
  return { ...lu, id: fourni ?? prereglages.ajouter(lu) };
}

module.exports = {
  codePrereglage: ({ nom, options: choisies }) =>
    codes.ecrireCode({
      nom: String(nom || "Préréglage").slice(0, 30),
      options: options.valider(choisies),
    }),
  copier: async (texte) => {
    await clipboard.writeText(String(texte).slice(0, LONGUEUR_MAX));
  },
  coller: async () => String(await clipboard.readText()).slice(0, LONGUEUR_MAX),
  ...puisPousser({
    lireCode,
    garderPrereglage: (prereglage) => prereglages.garder(prereglage),
    rendrePrereglage: (id) => prereglages.supprimer(id),
    supprimerPrereglage: supprimer,
    remettrePrereglages: () => enregistrer({ prereglagesCaches: [] }),
  }),
};
