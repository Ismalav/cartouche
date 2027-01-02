const fs = require("fs");
const { app } = require("electron");
const chemins = require("../../lib/chemins.cjs");
const ordre = require("../../lib/ordre.cjs");
const outils = require("../../lib/outils.cjs");
const visuels = require("../../lib/visuels.cjs");
const { t } = require("../../lib/langue.cjs");
const { Souci, ecrire } = require("../../lib/util.cjs");
const { demanderChemin } = require("../dialogues.cjs");
const { ajouterRom, lireDossier, rattraperVisuels } = require("../dossier.cjs");
const { reglerGraphismes } = require("../graphismes.cjs");
const { consolesUtiles, fDossier, jeu, jeux, leDossier } = require("../jeux.cjs");
const mods = require("../mods.cjs");
const { travail } = require("../messages.cjs");
const { appliquerReglages } = require("../parties.cjs");
const { FONDS, dossierCaptures, enregistrer, enregistres } = require("../reglages.cjs");
const { puisPousser } = require("./envoi.cjs");

async function choisirRom() {
  const fichier = await demanderChemin({
    title: t("Choisis la ROM extraite de ta cartouche"),
    properties: ["openFile"],
    filters: [
      {
        name: t("Jeu 3DS, DS, GBA ou Game Boy"),
        extensions: ["3ds", "cci", "cxi", "nds", "gba", "gbc", "gb"],
      },
    ],
  });
  return fichier && ajouterRom(fichier);
}

async function choisirDossier() {
  const dossier = await demanderChemin({
    title: t("Choisis le dossier où tu ranges tes jeux"),
    defaultPath: leDossier().chemin ?? undefined,
    properties: ["openDirectory"],
  });
  return dossier && lireDossier(dossier);
}

function relireDossier() {
  const { chemin } = leDossier();
  if (!chemin) throw new Souci("Choisis d'abord un dossier.");
  return lireDossier(chemin);
}

function retirerJeu(cle) {
  const dossier = leDossier();
  if (dossier.chemin) ecrire(fDossier, { ...dossier, retires: [...new Set([...dossier.retires, cle])] });
  ecrire(
    chemins.jeux,
    jeux().filter((j) => j.cle !== cle),
  );
}

/** Une liste vide rend l'ordre par temps de jeu. */
function ranger(cles) {
  const connus = new Set(jeux().map((j) => j.cle));
  if (!Array.isArray(cles) || !cles.every((cle) => connus.has(cle))) throw new Souci("Ce jeu n'existe plus.");
  enregistrer({ ordre: cles.length ? ordre.ranger(enregistres().ordre, cles) : [] });
}

async function choisirFond(cle, fond) {
  jeu(cle);
  if (!FONDS.includes(fond)) throw new Souci("Ce réglage n'existe pas.");
  if (fond === "perso") {
    const captures = dossierCaptures();
    const image = await demanderChemin({
      title: t("Choisis une image"),
      defaultPath: fs.existsSync(captures) ? captures : app.getPath("pictures"),
      properties: ["openFile"],
      filters: [{ name: "Image", extensions: ["png", "jpg", "jpeg", "webp"] }],
    });
    if (!image) return;
    visuels.choisirPerso(cle, image);
  }
  enregistrer({ fonds: { ...enregistres().fonds, [cle]: fond } });
}

module.exports = {
  ajouterRom,
  appliquerReglages,
  choisirDossier,
  choisirRom,
  mods: mods.lister,
  activerMod: mods.activer,
  ajouterArchiveMod: mods.ajouterArchive,
  ajouterDossierMod: mods.ajouterDossier,
  supprimerMod: mods.supprimer,
  rattraperVisuels,
  relireDossier,
  installer: () =>
    travail("Installation des outils", async (avance) => {
      for (const console of consolesUtiles()) await outils.installer(avance, console);
    }),
  ...puisPousser({
    choisirFond,
    ranger,
    retirerJeu,
    reglerGraphismes: (cle, choix) => reglerGraphismes(jeu(cle).cle, choix),
  }),
};
