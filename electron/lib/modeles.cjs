// Images des modèles : dessinées à la demande dans un fil à part, puis gardées dans le dossier du joueur.
const fs = require("fs");
const path = require("path");
const { Worker, isMainThread, parentPort } = require("worker_threads");
/**
 * À augmenter si le dessin change : les anciennes images ne servent plus. fvx.cjs range aussi les
 * dessins des jeux DS dans le premier dossier.
 */
const VERSION = 1;
const VERSION_2D = 2;
const TAILLE = 420;
const GRAND = 1300;

function dessinerVers(rom, famille, quoi, sortie) {
  const { Rom } = require("./romfs.cjs");
  const { charger } = require("./modele/index.cjs");
  const { dessiner, png } = require("./rendu.cjs");
  const { dessin } = require("./dessin.cjs");
  const romfs = new Rom(rom);
  try {
    const faire = () => {
      const modele = charger(romfs, famille, quoi);
      if (!modele) throw new Error("Modèle absent");
      return dessiner(modele, { taille: quoi.genre === "-grand" ? GRAND : TAILLE });
    };
    const dessinee = quoi.genre === "-2d" ? dessin(romfs, famille, quoi) : faire();
    fs.mkdirSync(path.dirname(sortie), { recursive: true });
    fs.writeFileSync(sortie + ".part", png(dessinee));
    fs.renameSync(sortie + ".part", sortie);
  } finally {
    romfs.fermer();
  }
}

/** Le modèle animé, prêt pour la carte graphique. */
function animer(rom, famille, quoi) {
  const { Rom } = require("./romfs.cjs");
  const { lireModele } = require("./modele/index.cjs");
  const { vivant } = require("./modele/vivant.cjs");
  const romfs = new Rom(rom);
  try {
    return vivant(lireModele(romfs, famille, quoi));
  } finally {
    romfs.fermer();
  }
}

const TRAVAUX = { dessinerVers, animer };

if (!isMainThread && parentPort)
  parentPort.on("message", ({ n: numero, travail, args }) => {
    try {
      parentPort.postMessage({ n: numero, bien: true, rendu: TRAVAUX[travail](...args) });
    } catch (e) {
      parentPort.postMessage({ n: numero, bien: false, erreur: String(e?.message ?? e) });
    }
  });

let fil = null;
let compte = 0;
let repos = null;
const attentes = new Map();
const enCours = new Map();
const rates = new Set();

function arreter() {
  clearTimeout(repos);
  fil?.terminate();
  fil = null;
  for (const f of attentes.values()) f(false);
  attentes.clear();
}

/** Rend ce que le travail a produit, « true » s'il ne produit rien, ou « false » s'il a échoué. */
function demander(travail, args) {
  if (!fil) {
    const travailleur = (fil = new Worker(__filename));
    travailleur.on("message", (message) => {
      attentes.get(message.n)?.(message.bien && (message.rendu ?? true));
      attentes.delete(message.n);
    });
    travailleur.on("error", () => {
      if (fil === travailleur) arreter();
    });
    travailleur.unref();
  }
  // Le fil s'arrête quand il n'a plus servi depuis une minute.
  clearTimeout(repos);
  repos = setTimeout(arreter, 60000);
  repos.unref?.();
  return new Promise((r) => {
    attentes.set(++compte, r);
    fil.postMessage({ n: compte, travail, args });
  });
}

/**
 * « nom » : espece-forme-sexe-brillant, comme l'écrit la fiche, puis « -2d » pour le petit dessin ou «
 * -grand » pour l'accueil. Rend le fichier de l'image, ou null si le jeu ne la donne pas.
 */
async function image(dossier, jeu, famille, nom) {
  const demande = /^(\d{1,4})-(\d{1,2})-([01])-([01])(-2d|-grand)?$/.exec(nom);
  if (!demande) return null;
  const version = demande[5] === "-2d" ? VERSION_2D : VERSION;
  const fichier = path.join(dossier, "modeles", `v${version}`, jeu.cle, nom + ".png");
  if (fs.existsSync(fichier)) return fichier;
  if (rates.has(fichier)) return null;
  if (!enCours.has(fichier))
    enCours.set(
      fichier,
      demander("dessinerVers", [
        jeu.chemin,
        famille,
        {
          espece: +demande[1],
          forme: +demande[2],
          femelle: demande[3] === "1",
          brillant: demande[4] === "1",
          genre: demande[5],
        },
        fichier,
      ]).finally(() => enCours.delete(fichier)),
    );
  if (await enCours.get(fichier)) return fichier;
  rates.add(fichier);
  return null;
}

/**
 * Jeux DS : les dessins sont faits d'avance (fvx.cjs). En 3D, le modèle vient d'un jeu 3DS du joueur,
 * s'il en a un ; sinon, le dessin du jeu. « autres » : [jeu 3DS, famille].
 */
async function imageDs(dossier, jeu, nom, autres) {
  const demande = /^(\d{1,4})-(\d{1,2})-([01])-([01])(-2d|-grand)?$/.exec(nom);
  if (!demande) return null;
  const [, espece, forme, femelle, brillant, genre] = demande;
  const dossierJeu = path.join(dossier, "modeles", `v${VERSION}`, jeu.cle);
  if (genre === "-grand") {
    for (const [j, famille] of autres) {
      const f = await image(dossier, j, famille, nom);
      if (f) return f;
    }
    const f = path.join(dossierJeu, nom + ".png");
    return fs.existsSync(f) ? f : null;
  }
  if (!genre)
    for (const [j, famille] of autres) {
      const f = await image(dossier, j, famille, nom);
      if (f) return f;
    }
  return (
    [
      `${espece}-${forme}-${femelle}-${brillant}`,
      `${espece}-${forme}-0-${brillant}`,
      `${espece}-0-${femelle}-${brillant}`,
      `${espece}-0-0-${brillant}`,
    ]
      .map((n) => path.join(dossierJeu, n + ".png"))
      .find((f) => fs.existsSync(f)) ?? null
  );
}

/** « -gestes » après le nom ajoute la sortie de la Ball et le cri, « -marche » ajoute aussi la marche. « sources » : les jeux 3DS où chercher, [jeu, famille]. Rend null si aucun ne connaît ce Pokémon. */
async function animation(sources, nom) {
  const demande = /^(\d{1,4})-(\d{1,2})-([01])-([01])(-gestes|-marche)?$/.exec(nom);
  if (!demande) return null;
  const [, espece, forme, femelle, brillant, gestes] = demande;
  const quoi = {
    espece: +espece,
    forme: +forme,
    femelle: femelle === "1",
    brillant: brillant === "1",
    gestes: !!gestes,
    marche: gestes === "-marche",
  };
  for (const [jeu, famille] of sources) {
    const bloc = await demander("animer", [jeu.chemin, famille, quoi]);
    if (bloc) return bloc;
  }
  return null;
}

module.exports = { animation, imageDs, image, dessinerVers, arreter };
