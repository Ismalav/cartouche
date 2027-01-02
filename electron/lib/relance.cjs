// Relance rapide : la version suivante est préparée pendant que tu joues, et peut repartir d'une
// sauvegarde faite juste avant le starter.
const fs = require("fs");
const path = require("path");
const chemins = require("./chemins.cjs");
const runs = require("./runs.cjs");
const fvx = require("./fvx.cjs");
const { outils } = require("./outils.cjs");
const { systeme } = require("./plateforme/index.cjs");
const { consoleDe } = require("./rom.cjs");
const { Souci, deplacer, lire, lireSansSouci, ecrire } = require("./util.cjs");
const prete = path.join(chemins.base, "prete");
const info = path.join(prete, "prete.json");
const cleDe = (cle, options) => JSON.stringify([cle, options, outils.fvx.version]);
/** Mémoire libre exigée : Java en prend jusqu'à 4,5 Go, et le jeu tourne en même temps. */
const MEMOIRE = 6 * 2 ** 30;
let travail = null; // { cle, fin }

/**
 * Crée une version randomisée dans un dossier. Avec certaines évolutions au hasard, FVX échoue pour une
 * seed et réussit avec la suivante.
 */
async function creer({ rom, titre, famille, options, dossier, calme }) {
  let seed = fvx.nouvelleSeed();
  for (let essai = 1; ; essai++) {
    try {
      return {
        seed,
        niveaux: await fvx.randomiser({
          rom,
          titre,
          famille,
          options,
          seed,
          dossierRun: dossier,
          dossierMod: path.join(dossier, "user", "load", "mods", titre),
          calme,
        }),
      };
    } catch (e) {
      if (essai === 3 || !(e instanceof Souci)) throw e;
      seed = fvx.nouvelleSeed();
    }
  }
}

const estPrete = (cle, options) => lireSansSouci(info, null)?.cle === cleDe(cle, options);

/**
 * Prépare la version suivante sans gêner le jeu. Sans gravité si cela échoue : la relance sera seulement
 * plus longue.
 */
function preparer(jeu, famille, options) {
  const cle = cleDe(jeu.cle, options);
  if (travail || estPrete(jeu.cle, options) || systeme.memoireLibre() < MEMOIRE) return;
  const fin = (async () => {
    fs.rmSync(prete, { recursive: true, force: true });
    fs.mkdirSync(prete, { recursive: true });
    const run = await creer({
      rom: jeu.chemin,
      titre: jeu.titre,
      famille,
      options,
      dossier: prete,
      calme: true,
    });
    ecrire(info, { cle, ...run });
  })()
    .catch((e) => {
      console.error("Préparation :", e.message);
      fs.rmSync(prete, { recursive: true, force: true });
    })
    .finally(() => {
      travail = null;
    });
  travail = { cle, fin };
}

/** Installe la version prête dans le dossier d'une nouvelle run, ou rend null. */
async function prendre(cle, options, dossier) {
  if (travail) await travail.fin; // même destinée à autre chose : le randomizer ne fait qu'une chose à la fois
  if (!estPrete(cle, options)) return null;
  const { seed, niveaux } = lire(info, {});
  fs.mkdirSync(path.dirname(dossier), { recursive: true });
  await deplacer(prete, dossier);
  fs.rmSync(path.join(dossier, "prete.json"), { force: true });
  return { seed, niveaux };
}

/* ---- Sauvegarde de départ : la sauvegarde du jeu lui-même, valable pour toutes les versions d'un même jeu. ---- */
const depart = (cle) => path.join(chemins.base, "departs", cle);
const unFichier = (cle) => consoleDe(cle) !== "3ds";

const sauvegarde = ({ id, titre, jeu }) =>
  unFichier(jeu)
    ? path.join(runs.dossierUser(id), "saves")
    : path.join(
        runs.dossierUser(id),
        "sdmc",
        "Nintendo 3DS",
        "0".repeat(32),
        "0".repeat(32),
        "title",
        titre.slice(0, 8).toLowerCase(),
        titre.slice(8).toLowerCase(),
        "data",
      );

const aDepart = (cle) =>
  fs.existsSync(path.join(depart(cle), "00000001", "main")) ||
  fs.existsSync(path.join(depart(cle), "jeu.sav"));

/**
 * Place du nom du joueur dans la sauvegarde. Le jeu crée le fichier dès le premier démarrage : sans nom,
 * la partie n'a jamais été sauvegardée.
 */
const NOM = { xy: 0x14048, oras: 0x14048, sm: 0x1238, usum: 0x1438 };

function sauvegardee(fichier, famille) {
  try {
    return fs.readFileSync(fichier).readUInt16LE(NOM[famille]) !== 0;
  } catch {
    return false;
  }
}

/**
 * Sauvegarde d'un jeu DS : ces jeux écrivent en deux endroits, tour à tour. Vide, la mémoire est remplie
 * de 0xFF ou de zéros.
 */
const NOM_DS = {
  dp: [0x64, 0x40064],
  pt: [0x68, 0x40068],
  rp: [0x68, 0x40068],
  hgss: [0x64, 0x40064],
  nb: [0x19404, 0x3d404],
  nb2: [0x19404, 0x3f404],
  bb2: [0x19404, 0x3f404],
  bz: [0x19404, 0x3f404],
};

function sauvegardeeDs(fichier, famille) {
  try {
    const octets = fs.readFileSync(fichier);
    return NOM_DS[famille].some((o) => {
      const v = octets.readUInt16LE(o);
      return v !== 0 && v !== 0xffff;
    });
  } catch {
    return false;
  }
}

/** Sauvegarde d'un jeu GBA : des blocs de 4 Ko, chacun signé par le jeu à la fin. SoulGold a sa signature. */
const SIGNATURES_GBA = [0x08012025, 0x21325842];

function sauvegardeeGba(fichier) {
  try {
    const b = fs.readFileSync(fichier);
    for (let i = 0xff8; i + 4 <= 0x1c000; i += 0x1000)
      if (SIGNATURES_GBA.includes(b.readUInt32LE(i))) return true;
  } catch {}
  return false;
}

/** Le nom du joueur. Jamais sauvegardée, la mémoire est unie : des zéros, ou 0xFF. */
const NOM_GB = { rb: 0x2598, j: 0x2598, oa: 0x200b, c: 0x200b };

function sauvegardeeGb(fichier, famille) {
  try {
    const lettre = fs.readFileSync(fichier)[NOM_GB[famille]];
    return lettre > 0 && lettre < 0xff;
  } catch {
    return false;
  }
}

/** Le fichier où le jeu sauvegarde, ou null. Une ROM renommée a pu en laisser un ancien à côté. */
function fichierSauvegarde(run) {
  const dossier = sauvegarde(run);
  if (!unFichier(run.jeu)) {
    const fichier = path.join(dossier, "00000001", "main");
    return fs.existsSync(fichier) ? fichier : null;
  }
  if (!fs.existsSync(dossier)) return null;
  const date = (fichier) => fs.statSync(fichier).mtimeMs;
  const fichiers = fs.readdirSync(dossier).filter((nom) => nom.endsWith(".sav"));
  return fichiers.map((nom) => path.join(dossier, nom)).sort((a, b) => date(b) - date(a))[0] ?? null;
}

/** Azahar note ici la taille prévue par le jeu : sans ce fichier, le jeu effacerait la sauvegarde. */
const FORMAT_3DS = Buffer.from("00000400010000000100000001000000", "hex");

/** Où écrire la sauvegarde d'une partie qui n'a encore jamais été lancée. */
function placeSauvegarde(run) {
  const dossier = sauvegarde(run);
  fs.mkdirSync(dossier, { recursive: true });
  if (unFichier(run.jeu)) return path.join(dossier, "jeu.sav");
  fs.writeFileSync(path.join(dossier, "00000001.metadata"), FORMAT_3DS);
  return path.join(dossier, "00000001", "main");
}

/** Cette sauvegarde contient-elle une partie ? */
const LECTURES = {
  "3ds": sauvegardee,
  ds: sauvegardeeDs,
  gba: sauvegardeeGba,
  gbc: sauvegardeeGb,
  gb: sauvegardeeGb,
};

function garderDepart(run, famille) {
  const fichier = fichierSauvegarde(run);
  const contient = LECTURES[consoleDe(run.jeu)];
  if (!fichier || !contient(fichier, famille))
    throw new Souci("Sauvegarde d'abord dans le jeu, juste avant de choisir ton starter.");
  oublierDepart(run.jeu);
  if (unFichier(run.jeu)) {
    fs.mkdirSync(depart(run.jeu), { recursive: true });
    fs.copyFileSync(fichier, path.join(depart(run.jeu), "jeu.sav"));
  } else fs.cpSync(sauvegarde(run), depart(run.jeu), { recursive: true });
}

const oublierDepart = (cle) => fs.rmSync(depart(cle), { recursive: true, force: true });

function poserDepart(run) {
  if (aDepart(run.jeu)) fs.cpSync(depart(run.jeu), sauvegarde(run), { recursive: true });
}

const attendre = () => travail?.fin;

module.exports = {
  attendre,
  creer,
  fichierSauvegarde,
  placeSauvegarde,
  preparer,
  prendre,
  estPrete,
  aDepart,
  garderDepart,
  oublierDepart,
  poserDepart,
};
