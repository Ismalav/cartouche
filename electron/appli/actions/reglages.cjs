const fs = require("fs");
const { shell } = require("electron");
const combinaisons = require("../../lib/combinaisons.cjs");
const CREDITS = require("../../lib/credits.json");
const favoris = require("../../lib/favoris.cjs");
const LIENS = require("../../lib/liens.json");
const nouveautes = require("../../lib/nouveautes.cjs");
const { outils } = require("../../lib/outils.cjs");
const REGLES = require("../../lib/regles.json");
const session = require("../../lib/session.cjs");
const couleurs = require("../../lib/couleurs.cjs");
const touches = require("../../lib/touches.cjs");
const { Souci } = require("../../lib/util.cjs");
const cadeaux = require("../cadeaux.cjs");
const { basculerPleinEcran, regler } = require("../changements.cjs");
const commun = require("../commun.cjs");
const { especes } = require("../defi.cjs");
const { dossierCaptures, enregistrer, langueVoulue, reglages } = require("../reglages.cjs");
const rapport = require("../rapport.cjs");
const { puisPousser } = require("./envoi.cjs");

function installerMaj() {
  if (session.courante() || commun.tache) throw new Souci("Termine d'abord ce qui est en cours.");
  return commun.maj.installer();
}

/** Tous les Pokémon, pour choisir ses favoris ou ses starters. Les clés avec un tiret sont des formes. */
async function listerEspeces(cle) {
  const { jeu, l: fiches } = await especes(cle);
  const colonne = langueVoulue() === "en" ? 1 : 0;
  return {
    jeu,
    l: Object.entries(fiches)
      .filter(([numero]) => !numero.includes("-"))
      .map(([numero, fiche]) => ({
        id: Number(numero),
        nom: fiche.n[colonne],
        total: fiche.s.reduce((a, b) => a + b, 0),
        legendaire: !!fiche.l,
      })),
  };
}

function reglerRaccourcis(choisis) {
  const { clavier } = touches.completer(reglages().touches);
  enregistrer({ raccourcis: combinaisons.completer(choisis, clavier) });
}

/** « changes » null : les couleurs d'origine du thème. */
function reglerCouleurs(theme, changes) {
  if (!couleurs.THEMES[theme]) return;
  enregistrer({
    couleurs: couleurs.changer(reglages().couleurs, theme, changes ?? couleurs.THEMES[theme]),
  });
}

async function ouvrirCaptures() {
  fs.mkdirSync(dossierCaptures(), { recursive: true });
  await shell.openPath(dossierCaptures());
}

module.exports = {
  creerRapport: () => rapport.creer(),
  installerMaj,
  ouvrirCaptures,
  regler,
  cadeaux: cadeaux.lister,
  especes: listerEspeces,
  fermer: () => commun.fen.close(),
  nouveautes: () => nouveautes.toutes(langueVoulue()),
  ouvrirCredit: (i) => shell.openExternal(CREDITS[i].lien),
  ouvrirDepot: (i) => shell.openExternal(Object.values(outils)[i].depot),
  ouvrirDiscord: () => shell.openExternal(LIENS.discord),
  ouvrirRegles: (duJeu) => shell.openExternal(duJeu ? REGLES.jeux.source : REGLES.source),
  pleinEcran: basculerPleinEcran,
  verifierMaj: () => commun.maj.verifier(),
  ...puisPousser({
    reglerCouleurs,
    reglerRaccourcis,
    recupererCadeau: cadeaux.recuperer,
    nouveautesLues: cadeaux.marquerNouveautesLues,
    reglerFavoris: async (choisis) => enregistrer({ favoris: favoris.valider(choisis, (await especes()).l) }),
    reglerTouches: (choisies) => enregistrer({ touches: touches.completer(choisies) }),
  }),
};
