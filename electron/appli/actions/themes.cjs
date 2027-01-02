const { shell } = require("electron");
const { t } = require("../../lib/langue.cjs");
const themes = require("../../lib/themes.cjs");
const { demanderChemin } = require("../dialogues.cjs");
const { dire } = require("../messages.cjs");
const { allumer, couper } = require("../themes.cjs");
const { puisPousser } = require("./envoi.cjs");

function creerTheme(css) {
  const fichier = themes.creer(css);
  allumer(fichier, true);
  return fichier;
}

function ajouterExemple() {
  const fichier = themes.ajouterExemple();
  allumer(fichier, true);
  return fichier;
}

async function importerTheme() {
  const chemin = await demanderChemin({
    title: t("Importer un thème"),
    filters: [{ name: "CSS", extensions: ["css"] }],
    properties: ["openFile"],
  });
  if (!chemin) return null;
  const fichier = themes.importer(chemin);
  allumer(fichier, true);
  return fichier;
}

function couperThemes() {
  dire(couper() ? "Tes thèmes CSS sont coupés." : "Tes thèmes CSS sont de retour.");
}

async function supprimerTheme(fichier) {
  allumer(fichier, false);
  await shell.trashItem(themes.cheminDe(fichier));
}

module.exports = {
  lireTheme: (fichier) => themes.lire(fichier),
  ouvrirDossierThemes: async () => {
    await shell.openPath(themes.DOSSIER);
  },
  ...puisPousser({
    ajouterExemple,
    allumerTheme: allumer,
    couperThemes,
    creerTheme,
    ecrireTheme: (fichier, css) => themes.ecrire(fichier, css),
    importerTheme,
    supprimerTheme,
  }),
};
