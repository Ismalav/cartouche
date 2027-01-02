// Créer, lancer et relancer une run.
const fs = require("fs");
const path = require("path");
const carte = require("../lib/carte.cjs");
const fulldex = require("../lib/fulldex.cjs");
const fulldexGba = require("../lib/fulldex-gba.cjs");
const { paquets } = require("../lib/plateforme/index.cjs");
const fvx = require("../lib/fvx.cjs");
const rom = require("../lib/rom.cjs");
const runs = require("../lib/runs.cjs");
const session = require("../lib/session.cjs");
const options = require("../lib/options.cjs");
const outils = require("../lib/outils.cjs");
const relance = require("../lib/relance.cjs");
const chemins = require("../lib/chemins.cjs");
const { Souci } = require("../lib/util.cjs");
const { t } = require("../lib/langue.cjs");
const { reglages, langueVoulue } = require("./reglages.cjs");
const { jeu } = require("./jeux.cjs");
const { dire, travail } = require("./messages.cjs");
const { optionsDe } = require("./defi.cjs");
const mods = require("./mods.cjs");
const commun = require("./commun.cjs");
const { graphismesDe } = require("./graphismes.cjs");

/**
 * Azahar numérote les boutons autrement selon la marque, et écoute toutes les manettes à la fois. Il ne lit
 * donc lui-même qu'une Xbox seule ; les autres passent par Cartouche, comme dans les menus.
 */
function commandesPour(choisies) {
  if (choisies === "clavier") return "clavier";
  const { xbox, autre } = commun.manettes;
  const voulue = choisies === "manette" || commun.manette;
  return voulue && xbox && !autre ? "manette" : "clavier";
}

const LARGES = {
  ds: { pilote: fulldex, reglage: "affichageDs" },
  gba: { pilote: fulldexGba, reglage: "affichageGba" },
};
/** FullDex ne connaît que les jeux officiels : un hack en garde le code, pas le programme. */
const enLarge = (cle) =>
  !!paquets.fulldex &&
  !rom.estHack(cle) &&
  !rom.estLibre(cle) &&
  reglages()[LARGES[rom.consoleDe(cle)]?.reglage] === "large";

/** Ce qu'il faut télécharger pour lancer ce jeu : sa console, ou FullDex. */
const outilPour = ({ cle, titre }) =>
  enLarge(cle) && LARGES[rom.consoleDe(cle)].pilote.connait(titre) ? "fulldex" : rom.consoleDe(cle);

/** Les changements de règles que FullDex sait faire. Jamais en IronMon, qui a les siennes. */
const aidesDe = (run) => {
  const permis = !runs.estIronmon(run.options);
  const { multiExp, niveauLimite } = reglages();
  return { multiExp: permis && multiExp, niveauLimite: permis && niveauLimite };
};

const choixJeu = async (cle) => {
  const choisis = reglages();
  const vue = (commun.carte ??= await carte.detecter());
  return {
    touches: choisis.touches,
    ...graphismesDe(cle),
    langue: langueVoulue(),
    carte: { numero: vue.numero, rendu: carte.retenir(choisis.rendu, vue.rendu) },
    son: choisis.son,
    volume: choisis.volume,
    disposition: choisis.disposition,
    large: enLarge(cle),
    commandes: commandesPour(choisis.commandes),
    fond: [0, 0, 0],
  };
};

async function randomiser(unJeu, id, choisies, seed) {
  return fvx.randomiser({
    rom: unJeu.chemin,
    titre: unJeu.titre,
    famille: rom.famille(unJeu.cle),
    options: choisies,
    seed,
    dossierRun: runs.dossier(id),
    dossierMod: runs.dossierMod(id, unJeu.titre),
  });
}

/** La fiche d'une partie neuve, avec les mods du joueur. « options » null : le jeu d'origine. */
function ficheDeRun({
  id,
  unJeu,
  numero,
  nom,
  nomPrereglage = rom.estLibre(unJeu.cle) ? "Jeu libre" : "Vanilla",
  options: choisies = null,
  version = {},
}) {
  const { mods: sesMods } = mods.poser(unJeu.cle, runs.dossierMod(id, unJeu.titre));
  const emulateur = outils.emulateurDe(rom.consoleDe(unJeu.cle));
  return {
    id,
    jeu: unJeu.cle,
    titre: unJeu.titre,
    nom:
      runs.nomPropre(nom) ||
      (choisies ? `Run ${numero}` : rom.estLibre(unJeu.cle) ? t`Partie ${numero}` : `Vanilla ${numero}`),
    numero,
    nomPrereglage,
    options: choisies,
    strict: !!choisies?.strict,
    definitif: !!choisies?.definitif,
    morts: 0,
    dresseurs: 0,
    seed: version.seed ?? null,
    niveaux: version.niveaux,
    boss: 0,
    outils: {
      [emulateur]: outils.outils[emulateur].version,
      fvx: outils.outils.fvx.version,
    },
    mods: sesMods,
    mod: runs.empreinteMod(id, unJeu.titre),
    creee: Date.now(),
    jouee: null,
    temps: 0,
    reprise: false,
  };
}

/** « nom » : facultatif, sinon la partie prend un numéro.
 * « remplace » : les runs IronMon que celle-ci efface, avec l'accord du joueur. Seule une run IronMon en
 * remplace une autre.
 */
async function nouvelleRun({ cle, options: choix, prereglage, normale, nom, remplace = [] }) {
  if (session.courante()) throw new Souci("Ferme d'abord la partie en cours.");
  const unJeu = jeu(cle);
  if (unJeu.libre && !normale) throw new Souci("Ce jeu se joue tel quel : il ne peut pas être randomisé.");
  const famille = rom.famille(cle);
  rom.controler(unJeu);
  const opts = normale ? null : options.sansAbsentes(options.valider(choix), famille);
  const effacees = runs
    .lister()
    .filter((r) => r.jeu === cle && runs.estIronmon(opts) && runs.estEphemere(r) && remplace.includes(r.id));
  const nomPrereglage = normale ? undefined : String(prereglage || "Personnalisé").slice(0, 30);
  if (opts) options.traduire(opts, famille); // refuse tout de suite une association impossible
  const run = await travail("Préparation de la nouvelle run", async (avance) => {
    await outils.installer(avance, outilPour(unJeu));
    const derniere = runs.lister().find((r) => r.jeu === cle);
    if (
      derniere?.jouee &&
      !derniere.finie &&
      !derniere.allegee &&
      !effacees.some((r) => r.id === derniere.id)
    ) {
      avance({ texte: "Copie de sécurité de la run précédente", part: null });
      runs.copier(derniere);
    }
    const numero = runs.numeroSuivant(cle);
    const id = runs.nouvelId(cle, numero);
    const dossier = runs.dossier(id);
    let version = {};
    try {
      if (!normale) {
        avance({ texte: "Création d'une nouvelle version aléatoire", part: null, brasse: true });
        version = await relance.prendre(cle, opts, dossier);
        if (!version) {
          fs.mkdirSync(dossier, { recursive: true });
          version = await relance.creer({
            rom: unJeu.chemin,
            titre: unJeu.titre,
            famille,
            options: opts,
            dossier,
          });
        }
      }
      fs.mkdirSync(dossier, { recursive: true });
      const nouvelle = runs.enregistrer(
        ficheDeRun({ id, unJeu, numero, nom, nomPrereglage, options: opts, version }),
      );
      if (!normale) relance.poserDepart(nouvelle);
      return nouvelle;
    } catch (erreur) {
      // Une run ratée ne doit pas apparaître, mais ses journaux servent à comprendre.
      const rate = path.join(chemins.base, "echecs", id);
      fs.mkdirSync(path.dirname(rate), { recursive: true });
      try {
        fs.rmSync(path.join(dossier, "user"), { recursive: true, force: true });
        fs.renameSync(dossier, rate);
      } catch {}
      throw erreur;
    }
  });
  for (const r of effacees) runs.modifier(r.id, { abandonnee: true });
  allegerAnciennes(cle);
  await session.lancer(run, unJeu.chemin, { ...(await choixJeu(cle)), ...aidesDe(run) });
}

/** Sans gravité si un fichier est encore pris : ce sera fait à la run suivante. */
function allegerAnciennes(cle) {
  for (const ancienne of runs.aAlleger(cle)) {
    try {
      runs.alleger(ancienne);
    } catch (e) {
      console.error("Allègement :", e.message);
    }
  }
}

/**
 * Nouvelle tentative avec les mêmes réglages, sans repasser par l'accueil. Une run IronMon est effacée
 * dès que la suivante est créée.
 */
async function relancer() {
  const courante = session.courante();
  if (!courante?.pret || courante.fin) throw new Souci("Le jeu n'est pas encore prêt.");
  const run = runs.obtenir(courante.run);
  if (!run.options) throw new Souci("La relance rapide sert aux runs randomisées.");
  commun.enchaine = { run: run.id, suivante: true };
  try {
    await session.quitter({ reprise: !run.finie });
    await nouvelleRun({
      cle: run.jeu,
      options: optionsDe(run),
      prereglage: run.nomPrereglage,
      nom: run.nom === `Run ${run.numero}` ? null : run.nom,
      remplace: [run.id],
    });
  } finally {
    commun.enchaine = null;
  }
}

const DELAI_SECOND_APPUI = 4000;
let demandeRelance = 0;

/** En jeu, la touche demande un second appui : sauf si la run est finie, une erreur coûterait trop cher. */
async function relancerEnJeu() {
  const run = runs.obtenir(session.courante().run);
  const maintenant = Date.now();
  if (!run.options) throw new Souci("La relance rapide sert aux runs randomisées.");
  if (!run.finie && maintenant - demandeRelance > DELAI_SECOND_APPUI) {
    demandeRelance = maintenant;
    return runs.estEphemere(run)
      ? t`Appuie encore une fois : ${run.nom} sera effacée`
      : t("Appuie encore une fois pour lancer une nouvelle tentative");
  }
  demandeRelance = 0;
  await relancer();
}

/**
 * Mode strict : on ne revient jamais en arrière. Seule la reprise faite en quittant reste possible, une
 * fois.
 */
function refuserStrict(run) {
  if (run.strict)
    throw new Souci(
      "Run en mode strict : pas de retour en arrière. Tu peux lever le mode strict dans Sauvegardes.",
    );
}

/** Revenir avant la défaite relance la run : sans ça, elle s'effacerait en quittant. */
const reprendreRun = (id) => {
  if (runs.obtenir(id).finie) runs.modifier(id, { finie: false });
};

const charger = async (emplacement) => {
  const courante = session.courante();
  if (courante) refuserStrict(runs.obtenir(courante.run));
  const charge = await session.charger(emplacement);
  if (courante) reprendreRun(courante.run);
  return charge;
};

/** Issue de secours : même run, même seed, mais chaque porte retrouve son bâtiment. */
async function batimentsOrigine(id) {
  if (session.courante()) throw new Souci("Ferme d'abord la partie en cours.");
  const run = runs.obtenir(id);
  const unJeu = jeu(run.jeu);
  const opts = { ...optionsDe(run), portes: "origine" };
  if (!run.options || run.options.portes === "origine")
    throw new Souci("Les bâtiments de cette run ne sont pas mélangés.");
  rom.controler(unJeu);
  await travail("Remise en place des bâtiments", async (avance) => {
    await outils.installer(avance, rom.consoleDe(run.jeu));
    await relance.attendre();
    const mod = runs.dossierMod(id, unJeu.titre);
    const ancien = mod + "-avant";
    fs.rmSync(ancien, { recursive: true, force: true });
    fs.renameSync(mod, ancien);
    try {
      await randomiser(unJeu, id, opts, run.seed);
    } catch (erreur) {
      fs.rmSync(mod, { recursive: true, force: true });
      fs.renameSync(ancien, mod);
      throw erreur;
    }
    fs.rmSync(ancien, { recursive: true, force: true });
    runs.modifier(id, { options: opts, mod: runs.empreinteMod(id, unJeu.titre), reprise: false });
  });
}

let ouverture = null;

/** Un double clic ne lance le jeu qu'une fois : le second attend le premier. */
function jouer(id, emplacement) {
  ouverture ??= ouvrir(id, emplacement).finally(() => {
    ouverture = null;
  });
  return ouverture;
}

async function ouvrir(id, emplacement) {
  let run = runs.obtenir(id);
  const unJeu = jeu(run.jeu);
  if (run.allegee) throw new Souci("Cette run est terminée. Il n'en reste que les statistiques.");
  if (run.abandonnee) run = runs.modifier(id, { abandonnee: false });
  if (emplacement !== undefined && !(emplacement === runs.REPRISE && run.reprise)) refuserStrict(run);
  rom.controler(unJeu);
  const c = outilPour({ cle: run.jeu, titre: run.titre });
  if (!outils.prets(c)) await travail("Installation des outils", (a) => outils.installer(a, c));
  const moteur = c === "fulldex" ? fulldex.moteur : undefined;
  const reprise = runs.reprisePresente(run) && runs.estDuMoteur(run, runs.REPRISE, moteur);
  await session.lancer(run, unJeu.chemin, {
    ...(await choixJeu(run.jeu)),
    ...aidesDe(run),
    etat: emplacement ?? (reprise ? runs.REPRISE : null),
  });
  if (emplacement === undefined && run.reprise && !reprise)
    dire("La reprise est introuvable. Le jeu repart de ta dernière sauvegarde faite dans le jeu.");
  if (emplacement !== undefined && emplacement !== runs.REPRISE) reprendreRun(id);
}

function partiePrete() {
  const courante = session.courante();
  if (!courante?.pret || courante.fin) throw new Souci("Le jeu n'est pas encore prêt.");
  return courante;
}

/** Ferme et rouvre l'émulateur : au même endroit avec la reprise, sinon à la sauvegarde du jeu. */
async function rouvrir(id, { reprise }) {
  commun.enchaine = { run: id, suivante: false };
  try {
    await session.quitter({ reprise });
    await jouer(id);
  } finally {
    commun.enchaine = null;
  }
}

/** L'émulateur ne lit ses réglages d'image et ses touches qu'au démarrage. */
const appliquerReglages = () => rouvrir(partiePrete().run, { reprise: true });

/** Repart de la dernière sauvegarde faite dans le jeu, sans toucher à la run. */
async function redemarrer() {
  const { run: id } = partiePrete();
  refuserStrict(runs.obtenir(id));
  reprendreRun(id);
  if (!(await session.redemarrer())) await rouvrir(id, { reprise: false });
}

let demandeRedemarrage = 0;

/** En jeu, la touche demande un second appui : ce qui n'est pas sauvegardé serait perdu. */
async function redemarrerEnJeu() {
  refuserStrict(runs.obtenir(partiePrete().run));
  const maintenant = Date.now();
  if (maintenant - demandeRedemarrage > DELAI_SECOND_APPUI) {
    demandeRedemarrage = maintenant;
    return t("Appuie encore une fois pour redémarrer le jeu");
  }
  demandeRedemarrage = 0;
  await redemarrer();
  return t("Jeu redémarré");
}

module.exports = {
  ficheDeRun,
  appliquerReglages,
  nouvelleRun,
  relancer,
  relancerEnJeu,
  redemarrer,
  redemarrerEnJeu,
  charger,
  batimentsOrigine,
  jouer,
};
