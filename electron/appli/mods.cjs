// Les mods 3DS que le joueur ajoute à un jeu.
const fs = require("fs");
const path = require("path");
const chemins = require("../lib/chemins.cjs");
const { t } = require("../lib/langue.cjs");
const mods = require("../lib/mods.cjs");
const outils = require("../lib/outils.cjs");
const rom = require("../lib/rom.cjs");
const { Souci } = require("../lib/util.cjs");
const { demanderChemin } = require("./dialogues.cjs");
const { jeu } = require("./jeux.cjs");
const { dire } = require("./messages.cjs");

const jeu3ds = (cle) => {
  if (rom.consoleDe(cle) !== "3ds") throw new Souci("Les mods marchent seulement avec les jeux 3DS.");
  return jeu(cle);
};

async function ajouterDossier(cle) {
  const { titre } = jeu3ds(cle);
  const dossier = await demanderChemin({
    title: t("Choisis le dossier du mod"),
    properties: ["openDirectory"],
  });
  if (dossier) mods.ajouter({ cle, titre, dossier, nom: path.basename(dossier) });
  return mods.lister(cle);
}

async function ajouterArchive(cle) {
  const { titre } = jeu3ds(cle);
  const archive = await demanderChemin({
    title: t("Choisis l'archive du mod"),
    properties: ["openFile"],
    filters: [{ name: "Zip, 7z, rar", extensions: ["zip", "7z", "rar"] }],
  });
  if (!archive) return mods.lister(cle);
  const dossier = fs.mkdtempSync(path.join(chemins.base, "mod-"));
  try {
    await outils.ouvrirArchive(archive, dossier).catch(() => {
      throw new Souci("Impossible d'ouvrir cette archive. Extrais-la, puis choisis son dossier.");
    });
    mods.ajouter({ cle, titre, dossier, nom: path.parse(archive).name });
  } finally {
    fs.rmSync(dossier, { recursive: true, force: true });
  }
  return mods.lister(cle);
}

function activer(cle, id, actif) {
  mods.activer(cle, id, actif);
  return mods.lister(cle);
}

function supprimer(cle, id) {
  mods.supprimer(cle, id);
  return mods.lister(cle);
}

/** Rend ce que la partie retient de ses mods. */
function poser(cle, dossierMod) {
  if (rom.consoleDe(cle) !== "3ds") return {};
  const { noms, genes } = mods.poser(cle, dossierMod);
  if (genes.length)
    dire(
      t`La randomisation change les mêmes fichiers que ${genes.join(", ")} : une partie du mod est ignorée.`,
    );
  return noms.length ? { mods: noms } : {};
}

module.exports = { activer, ajouterArchive, ajouterDossier, lister: mods.lister, poser, supprimer };
