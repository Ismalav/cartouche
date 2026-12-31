// Les mods 3DS du joueur : des fichiers qui remplacent ceux du jeu. Ils sont gardés par jeu, puis copiés
// dans chaque nouvelle partie, qui ne change donc plus ensuite.
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const chemins = require("./chemins.cjs");
const { Souci, ecrire, lire } = require("./util.cjs");

const PROFONDEUR = 6;
const DOSSIERS = ["romfs", "romfs_ext", "exefs"];
/** Le programme du jeu, entier ou corrigé. Azahar le cherche dans « exefs ». */
const PROGRAMME = ["code.bin", "code.ips", "code.bps"];
const TITRE_3DS = /^0004000[0-9a-f]{9}$/i;

const racine = (cle) => path.join(chemins.base, "mods", cle);
const fiche = (cle, id) => path.join(racine(cle), id, "mod.json");
const contenu = (cle, id) => path.join(racine(cle), id, "contenu");

const lister = (cle) =>
  (fs.existsSync(racine(cle)) ? fs.readdirSync(racine(cle)) : [])
    .map((id) => ({ id, ...lire(fiche(cle, id), {}) }))
    .filter((mod) => mod.nom)
    .sort((a, b) => a.ajoute - b.ajoute);

const estPiece = (entree) =>
  entree.isDirectory()
    ? DOSSIERS.includes(entree.name.toLowerCase())
    : PROGRAMME.includes(entree.name.toLowerCase());

/** Chaque dossier qui contient des pièces de mod. « titre » : le jeu visé, quand le chemin le dit. */
function trouver(dossier, titre = null, reste = PROFONDEUR) {
  const entrees = fs.readdirSync(dossier, { withFileTypes: true });
  if (entrees.some(estPiece)) return [{ dossier, titre }];
  if (!reste) return [];
  return entrees
    .filter((entree) => entree.isDirectory())
    .flatMap(({ name }) =>
      trouver(path.join(dossier, name), TITRE_3DS.test(name) ? name.toUpperCase() : titre, reste - 1),
    );
}

/** Un mod prévu pour plusieurs jeux a un dossier pour chacun. */
function choisir(trouves, titre) {
  if (!trouves.length) throw new Souci("Aucun mod 3DS ici. Il doit contenir un dossier romfs ou exefs.");
  const sien =
    trouves.find((trouve) => trouve.titre === titre) ?? trouves.find((trouve) => trouve.titre === null);
  if (!sien) throw new Souci("Ce mod est fait pour un autre jeu.");
  return sien.dossier;
}

function ranger(depuis, vers) {
  for (const entree of fs.readdirSync(depuis, { withFileTypes: true }).filter(estPiece)) {
    const nom = entree.name.toLowerCase();
    const place = entree.isDirectory() ? path.join(vers, nom) : path.join(vers, "exefs", nom);
    fs.cpSync(path.join(depuis, entree.name), place, { recursive: true });
  }
}

function ajouter({ cle, titre, dossier, nom }) {
  const source = choisir(trouver(dossier), titre.toUpperCase());
  const id = crypto.randomBytes(4).toString("hex");
  try {
    ranger(source, contenu(cle, id));
    ecrire(fiche(cle, id), { nom: String(nom).slice(0, 60), actif: true, ajoute: Date.now() });
  } catch (erreur) {
    fs.rmSync(path.join(racine(cle), id), { recursive: true, force: true });
    throw erreur;
  }
}

function leMod(cle, id) {
  const mod = lister(cle).find((candidat) => candidat.id === id);
  if (!mod) throw new Souci("Ce mod n'existe plus.");
  return mod;
}

function activer(cle, id, actif) {
  const { nom, ajoute } = leMod(cle, id);
  ecrire(fiche(cle, id), { nom, ajoute, actif: !!actif });
}

const supprimer = (cle, id) =>
  fs.rmSync(path.join(racine(cle), leMod(cle, id).id), { recursive: true, force: true });

const fichiersDe = (dossier) =>
  fs
    .readdirSync(dossier, { recursive: true, withFileTypes: true })
    .filter((entree) => entree.isFile())
    .map((entree) => path.relative(dossier, path.join(entree.parentPath, entree.name)));

const estProgramme = (relatif) => PROGRAMME.includes(path.basename(relatif).toLowerCase());

/**
 * Copie les mods actifs dans la partie. Ce que la randomisation a déjà changé garde sa version : « genes »
 * nomme les mods qui n'ont pas pu tout poser.
 */
function poser(cle, dossierMod) {
  const actifs = lister(cle).filter((mod) => mod.actif);
  const randomises = new Set(
    (fs.existsSync(dossierMod) ? fichiersDe(dossierMod) : []).map((relatif) => relatif.toLowerCase()),
  );
  const programmePris = [...randomises].some(estProgramme);
  const genes = [];
  for (const { id, nom } of actifs) {
    const source = contenu(cle, id);
    const fichiers = fichiersDe(source);
    const libres = fichiers.filter(
      (relatif) => !randomises.has(relatif.toLowerCase()) && !(programmePris && estProgramme(relatif)),
    );
    if (libres.length < fichiers.length) genes.push(nom);
    for (const relatif of libres) {
      const place = path.join(dossierMod, relatif);
      fs.mkdirSync(path.dirname(place), { recursive: true });
      fs.copyFileSync(path.join(source, relatif), place);
    }
  }
  return { noms: actifs.map((mod) => mod.nom), genes };
}

module.exports = { activer, ajouter, lister, poser, supprimer };
