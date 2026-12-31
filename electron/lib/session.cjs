// Lance l'émulateur d'une run et le pilote : Azahar pour la 3DS, melonDS pour la DS, mGBA pour la GBA.
// Une seule partie à la fois.
const fs = require("fs");
const path = require("path");
const { spawn, execFile } = require("child_process");
const { EventEmitter } = require("events");
const rom = require("./rom.cjs");
const runs = require("./runs.cjs");
const journal = require("./journal.cjs");
const qt = require("./qtconfig.cjs");
const cadre = require("./cadre.cjs");
const azahar = require("./azahar.cjs");
const melon = require("./melon.cjs");
const mgba = require("./mgba.cjs");
const { Souci, attendre, horodatage } = require("./util.cjs");
const { t } = require("./langue.cjs");
const { MAC } = require("./plateforme.cjs");
const { autorise, oublier } = require("./premier-plan.cjs");

const ev = new EventEmitter();
let partie = null; // { run, pilote, proc, pret, occupe, finVoulue, menu, image, dispo, inverse, attente }
let hote = null; // { fen, fiche(run) } : la fenêtre qui accueille le jeu. Absente dans les essais du moteur.

const accueillir = (h) => {
  hote = h;
};

const PILOTES = { "3ds": azahar, ds: melon, gba: mgba };
const piloteDe = (run) => PILOTES[rom.consoleDe(run.jeu)];

/** Relie le dossier de données de l'émulateur à la run : il ne voit alors qu'elle. */
function brancher(run, pilote = piloteDe(run)) {
  const lien = path.join(pilote.dossier(), pilote.lien);
  const cible = runs.dossierUser(run.id);
  fs.mkdirSync(path.join(cible, "states"), { recursive: true });
  let infos = null;
  try {
    infos = fs.lstatSync(lien);
  } catch {}
  if (infos?.isSymbolicLink()) fs.unlinkSync(lien);
  else if (infos) fs.renameSync(lien, `${lien}-ancien-${horodatage()}`);
  fs.symlinkSync(cible, lien, "junction");
  if (fs.realpathSync(lien).toLowerCase() !== fs.realpathSync(cible).toLowerCase())
    throw new Souci("Impossible d'isoler la run. Le jeu n'a pas été lancé, pour protéger tes sauvegardes.");
}

const dejaOuvert = (exe) =>
  new Promise((resoudre) => {
    if (MAC) return execFile("pgrep", ["-x", path.basename(exe)], (e) => resoudre(!e));
    execFile(
      "tasklist",
      ["/FI", `IMAGENAME eq ${exe}`, "/NH", "/FO", "CSV"],
      { windowsHide: true },
      (e, out) => resoudre(String(out).toLowerCase().includes(exe.toLowerCase())),
    );
  });

/** Les choix d'image et de commandes, sans les touches : ce qu'il faut pour comprendre un plantage. */
const prudent = ({ touches: _touches, fond: _fond, ...choix }) => choix;

/** Au lancement suivant, l'émulateur recommence son journal : la fin de celui-ci est gardée tout de suite. */
function noterPlantage({ run, pilote }) {
  if (pilote.journal)
    journal.noter(pilote.nom, `fin de son journal :\n${journal.finDe(pilote.journal(run))}`);
}

const messagePlantage = ({ pret, pilote }, lisse) => {
  if (pret) return t`${pilote.nom} s'est fermé tout seul. Tes sauvegardes sont toujours là.`;
  return lisse
    ? t`${pilote.nom} s'est fermé avant le début du jeu. Réessaie sans lissage ; si cela continue, vérifie la ROM.`
    : t`${pilote.nom} s'est fermé avant le début du jeu. Si cela continue, vérifie la ROM.`;
};

let lancement = false;

/** Un second clic pendant le démarrage ouvrirait deux émulateurs sur la même sauvegarde. */
async function lancer(run, origine, choix) {
  if (partie || lancement) throw new Souci("Une partie est déjà en cours.");
  lancement = true;
  try {
    await demarrer(run, origine, choix);
  } finally {
    lancement = false;
  }
}

async function demarrer(run, origine, { etat = null, ...choix } = {}) {
  const pilote = piloteDe(run);
  if (MAC && hote && !autorise())
    throw new Souci(
      "Cartouche a besoin de l'accès Accessibilité pour placer le jeu et lui envoyer tes touches. Active Cartouche dans Réglages Système, Confidentialité et sécurité, Accessibilité, puis relance la partie.",
    );
  if (await dejaOuvert(pilote.exe))
    throw new Souci(t`${pilote.nom} est déjà ouvert. Ferme-le, puis relance la partie.`);
  if (runs.empreinteMod(run.id, run.titre) !== run.mod)
    throw new Souci(
      "Les fichiers randomisés de cette run ont été modifiés ou sont incomplets. Le jeu n'a pas été lancé, pour protéger tes sauvegardes.",
    );
  if (etat !== null) runs.verifierEtat(run, etat);
  const jeu = pilote.rom(run, origine);
  const { son = true, volume = 45 } = choix;
  brancher(run, pilote);
  const prepare = await pilote.preparer(run, jeu, { ...choix, etat });
  // La reprise automatique n'est valable qu'après un retour au menu : sinon elle pourrait être plus
  // vieille que la sauvegarde du jeu.
  run = runs.modifier(run.id, { jouee: Date.now(), reprise: false });
  const proc = (pilote.lancer ?? spawn)(path.join(pilote.dossier(), pilote.exe), pilote.args(jeu, !!hote), {
    cwd: pilote.depuis?.(jeu) ?? pilote.dossier(),
    stdio: "ignore",
    env: { ...process.env, ...pilote.env },
  });
  partie = {
    run,
    pilote,
    proc,
    pret: false,
    occupe: false,
    vitesse: 1,
    volume,
    muet: !son,
    menu: false,
    touches: choix.touches,
    attente: [],
    dispo: choix.disposition ?? "large",
    inverse: false,
    ...prepare,
  };
  const moi = partie;
  proc.once("error", () =>
    finir(moi, t`${pilote.nom} n'a pas pu démarrer. Ton antivirus l'a peut-être bloqué.`),
  );
  journal.noter(pilote.nom, "lancé pour", run.jeu, prudent(choix));
  proc.once("exit", (code) => {
    journal.noter(pilote.nom, `fermé, code ${code}`);
    if (moi.finVoulue) return finir(moi, null);
    noterPlantage(moi);
    finir(moi, messagePlantage(moi, !!choix.filtre && choix.filtre !== "aucun"));
  });
  ev.emit("maj");
  Promise.resolve(pilote.demarrer(moi, () => partie === moi)).catch((e) =>
    console.error("Démarrage :", e.message),
  );
  integrer(moi);
  suivre(moi, etat);
}

/**
 * Dès que les fenêtres de l'émulateur existent, elles entrent dans celle de Cartouche, invisibles
 * jusqu'au début du jeu.
 */
async function integrer(moi) {
  while (hote && partie === moi) {
    const fenetres = await moi.pilote.fenetres(moi, () => partie === moi);
    if (fenetres) {
      if (partie === moi)
        cadre.attacher(fenetres, hote.fen, () => ({
          disposition: moi.dispo,
          fiche: ficheDe(moi),
          console: moi.pilote.console,
          inverse: moi.inverse,
          trou: !MAC,
          opengl: moi.rendu === "opengl",
        }));
      return;
    }
    await attendre(40);
  }
}

const ficheDe = (moi) => !moi.pilote.sansFiche && !!hote?.fiche(moi.run);

function finir(moi, erreur) {
  if (partie !== moi) return;
  partie = null;
  cadre.oublier();
  oublier?.(moi.proc.pid);
  moi.pilote.fini(moi.run, moi);
  ev.emit("fin", erreur, moi.run.id, moi.rendu);
}

async function suivre(moi, etat) {
  let dernier = 0;
  while (partie === moi) {
    const mesures = await moi.pilote.mesures(moi);
    if (partie !== moi) return;
    const maintenant = Date.now();
    if (mesures?.marche && (!hote || cadre.actif())) {
      if (!moi.pret) {
        moi.pret = true;
        if (cadre.actif()) cadre.montrer();
        ev.emit("maj");
        if (etat !== null) {
          await attendre(1500);
          if (partie === moi) await lireEtat(etat).catch((e) => ev.emit("souci", e.message));
        }
      } else if (dernier) {
        // Temps réel passé en jeu. Un trou de plus de 5 s (veille du PC) n'est pas compté.
        const d = maintenant - dernier;
        if (d < 5000) moi.run.temps += d;
        if (maintenant - (moi.note || 0) > 5000) {
          moi.note = maintenant;
          runs.modifier(moi.run.id, { temps: moi.run.temps });
        }
      }
      dernier = maintenant;
    } else dernier = 0;
    await attendre(1000);
  }
}

async function seul(action) {
  if (!partie?.pret) throw new Souci("Le jeu n'est pas encore prêt.");
  if (partie.occupe) throw new Souci("Une sauvegarde est déjà en cours.");
  const moi = partie;
  moi.occupe = true;
  try {
    return await action(moi);
  } finally {
    moi.occupe = false;
  }
}

/** Les émulateurs n'exécutent pas ces demandes pendant une pause. */
const enPause = async () => {
  const m = partie && (await partie.pilote.mesures(partie));
  return !!m && !m.marche;
};

/** Le compteur de l'émulateur ne change qu'une fois par seconde. */
const COMPTEUR = 1100;

/** Le compteur tombe parfois à zéro un instant, sans pause : une seconde lecture le confirme. */
async function enPauseSure() {
  if (!(await enPause())) return false;
  await attendre(COMPTEUR);
  return enPause();
}

const refuserPause = async () => {
  if (await enPauseSure()) throw new Souci("Le jeu est en pause. Reprends-le, puis recommence.");
};

/** Fait tourner le jeu sans le montrer, le temps d'une action demandée dans le menu. */
async function horsMenu(action, { rester }) {
  const moi = partie;
  if (!moi?.menu) return action();
  await reveiller();
  try {
    return await action();
  } finally {
    if (partie === moi && rester) {
      await basculerPause();
      await attendre(80);
      hote?.fen.focus();
    }
  }
}

const basculerPause = () => partie.pilote.pause(partie);

/**
 * L'émulateur n'écoute ses touches qu'au premier plan : on le vise, on envoie ce qui attendait, puis on
 * lève la pause.
 */
async function reveiller() {
  const moi = partie;
  await cadre.viser();
  await attendre(120);
  for (const f of moi.attente.splice(0)) f();
  for (let essai = 0; essai < 3 && partie === moi; essai++) {
    await basculerPause();
    await enPause();
    // Le compteur de l'émulateur ne change qu'une fois par seconde : rappuyer plus tôt remettrait la pause.
    for (let i = 0; i < 18; i++) {
      await attendre(100);
      if (!(await enPause())) return;
    }
    await cadre.viser();
    await attendre(120);
  }
}

/** Le menu par-dessus le jeu : image figée, pause, puis la fenêtre du jeu s'efface. */
async function ouvrirMenu() {
  const moi = partie;
  if (!moi?.pret || moi.menu || moi.occupe || !cadre.actif()) return false;
  moi.menu = true;
  if (!(await enPause())) {
    moi.image = await moi.pilote.capture(moi).catch(() => null);
    if (partie !== moi) return false;
    await basculerPause();
    await attendre(80);
  }
  await cadre.cacher();
  if (partie !== moi) return false;
  hote.fen.focus();
  ev.emit("maj");
  return true;
}

async function reprendre() {
  const moi = partie;
  if (!moi?.menu) return;
  await cadre.montrer();
  await reveiller();
  if (partie !== moi) return;
  moi.menu = false;
  ev.emit("maj");
}

function changerDisposition() {
  const l = Object.keys(qt.DISPOSITIONS);
  const suivante = l[(l.indexOf(partie.dispo) + 1) % l.length];
  envoyer("disposition");
  partie.dispo = suivante;
  cadre.poser(true);
  ev.emit("maj");
  return suivante;
}

/** L'émulateur ne sait que passer à la disposition suivante : on avance jusqu'à la bonne. */
function choisirDisposition(voulue) {
  if (!partie?.pret || !Object.hasOwn(qt.DISPOSITIONS, voulue)) return;
  while (partie.dispo !== voulue) changerDisposition();
}

function inverser() {
  if (!partie?.pret) return;
  envoyer("inverser");
  partie.inverse = !partie.inverse;
  cadre.poser(true);
  ev.emit("maj");
}

const sauver = (n) => horsMenu(() => ecrireEtat(n), { rester: true });

async function charger(emplacement) {
  if (partie) runs.verifierEtat(partie.run, emplacement);
  await horsMenu(() => lireEtat(emplacement), { rester: false });
  quitterMenu();
}

function quitterMenu() {
  if (!partie?.menu) return;
  cadre.montrer();
  partie.menu = false;
  ev.emit("maj");
}

/** Comme le bouton de la console : le jeu repart de sa propre sauvegarde. Faux si l'émulateur ne sait pas. */
async function redemarrer() {
  const fait = await horsMenu(
    () =>
      seul(async (moi) => {
        await refuserPause();
        return moi.pilote.redemarrer(moi);
      }),
    { rester: false },
  );
  if (fait) quitterMenu();
  return fait;
}

async function ecrireEtat(emplacement) {
  return seul(async (moi) => {
    await refuserPause();
    const fichier = runs.fichierEtat(moi.run, emplacement);
    const prec = fichier + ".prec";
    let png = null;
    // Juste après une autre sauvegarde, Azahar peut refuser la première demande.
    for (let i = 0; i < 3 && !png; i++) {
      try {
        png = await moi.pilote.capture(moi);
      } catch {
        await attendre(400);
      }
    }
    const existait = fs.existsSync(fichier);
    if (existait) {
      fs.rmSync(prec, { force: true });
      fs.renameSync(fichier, prec);
    }
    let bon = false;
    try {
      bon = await moi.pilote.sauver(moi, emplacement, fichier);
    } catch {}
    if (!bon) {
      if (existait) {
        fs.rmSync(fichier, { force: true });
        fs.renameSync(prec, fichier);
      }
      throw new Souci("La sauvegarde a échoué. L'ancienne a été conservée.");
    }
    runs.noterEtat(moi.run, emplacement, png);
    ev.emit("maj");
  });
}

async function lireEtat(emplacement) {
  return seul(async (moi) => {
    await refuserPause();
    runs.verifierEtat(moi.run, emplacement);
    let bon = false;
    try {
      bon = await moi.pilote.charger(moi, emplacement);
    } catch {}
    if (!bon) throw new Souci(t`${moi.pilote.nom} a refusé de charger cette sauvegarde.`);
  });
}

async function capturer(dossier) {
  if (!partie?.pret) throw new Souci("Le jeu n'est pas encore prêt.");
  await refuserPause();
  let png;
  try {
    png = await partie.pilote.capture(partie, true);
  } catch {
    throw new Souci("La capture a échoué. Réessaie.");
  }
  fs.mkdirSync(dossier, { recursive: true });
  const fichier = path.join(dossier, `${partie.run.nom.replace(/[\\/:*?"<>|]/g, "")} ${horodatage()}.png`);
  fs.writeFileSync(fichier, png);
  return fichier;
}

/** Demande au pilote de l'émulateur ; pendant le menu, la demande attend la reprise. */
const envoyer = (quoi, ...args) => {
  const moi = partie;
  const appeler = () => moi.pilote[quoi](moi, ...args);
  if (moi.menu) return void moi.attente.push(appeler);
  if (appeler() === false) throw new Souci("La fenêtre du jeu est introuvable.");
};

/** Sur Mac, melonDS et mGBA ne lisent leur volume qu'à l'ouverture (voir mac/volume.cjs). */
const SON_PLUS_TARD = "Ce réglage du son s'appliquera au prochain lancement du jeu.";

function mettreSon(actif) {
  if (!partie?.pret || partie.muet === !actif || process.env.CARTOUCHE_MUET) return;
  envoyer("son", actif);
  partie.muet = !actif;
  if (partie.pilote.sonAuLancement?.son) ev.emit("souci", SON_PLUS_TARD);
}

function mettreVolume(volume) {
  if (!partie) return;
  partie.volume = volume;
  if (!partie.pret || process.env.CARTOUCHE_MUET) return;
  envoyer("volume");
  if (partie.pilote.sonAuLancement?.volume) ev.emit("souci", SON_PLUS_TARD);
}

/** Sans vitesse voulue : la vitesse suivante, puis retour à la normale. */
function changerVitesse(voulue) {
  if (!partie?.pret) throw new Souci("Le jeu n'est pas encore prêt.");
  const l = partie.pilote.vitesses;
  if (!l.includes(voulue)) voulue = l[(l.indexOf(partie.vitesse) + 1) % l.length];
  partie.vitesse = voulue;
  envoyer("vitesse", voulue);
  ev.emit("maj");
  return voulue;
}

const pause = () => {
  if (!partie?.pret) throw new Souci("Le jeu n'est pas encore prêt.");
  envoyer("pause");
};

/** Boutons de manette tenus, lus par la page. Rien ne passe pendant le menu. */
const boutons = (masque) => {
  if (partie?.pret) partie.pilote.boutons(partie, partie.menu ? 0 : masque);
};

/** De quoi lire l'équipe, le combat et le sac dans la mémoire du jeu, ou null. */
const memoire = async (famille) => (partie?.pret ? partie.pilote.memoire(partie, famille) : null);

/** Retour au menu : état de reprise, puis fermeture normale de l'émulateur. */
async function quitter({ reprise = true } = {}) {
  const moi = partie;
  if (!moi || moi.finVoulue) return;
  moi.finVoulue = true;
  ev.emit("maj");
  const r = runs.obtenir(moi.run.id);
  if (moi.pret && reprise && !(r.finie && runs.estEphemere(r))) {
    // En pause, on relance le jeu le temps de créer la reprise.
    if (moi.menu || (await enPauseSure())) await reveiller();
    else if (moi.pilote.console !== "3ds") moi.image = await moi.pilote.capture(moi).catch(() => null);
    cadre.cacher();
    try {
      await ecrireEtat(runs.REPRISE);
      runs.modifier(moi.run.id, { reprise: true });
    } catch {
      ev.emit(
        "souci",
        "La reprise automatique n'a pas pu être créée. Ta sauvegarde faite dans le jeu est intacte.",
      );
    }
  }
  if (partie !== moi) return;
  runs.modifier(moi.run.id, { temps: moi.run.temps });
  // Comme la croix de la fenêtre : l'émulateur termine proprement.
  cadre.cacher();
  await cadre.detacher();
  moi.pilote.fermer(moi);
  for (let i = 0; i < 60 && partie === moi; i++) await attendre(250);
  if (partie === moi) moi.proc.kill();
}

const courante = () =>
  partie && {
    run: partie.run.id,
    pret: partie.pret,
    pid: partie.proc.pid,
    temps: partie.run.temps,
    vitesse: partie.vitesse,
    vitesses: partie.pilote.vitesses,
    menu: partie.menu,
    fin: !!partie.finVoulue,
    integre: cadre.actif(),
    fiche: ficheDe(partie),
    disposition: partie.dispo,
    inverse: partie.inverse,
    console: partie.pilote.console,
    trou: !MAC,
    relais: partie.pilote.console !== "3ds" || !!partie.relais,
  };

/** Les touches avec lesquelles la partie en cours a été lancée. */
const touches = () => partie && (partie.touches ?? {});

const image = () => partie?.image ?? null;

module.exports = {
  accueillir,
  ouvrirMenu,
  reprendre,
  changerDisposition,
  choisirDisposition,
  mettreVolume,
  image,
  ev,
  lancer,
  sauver,
  charger,
  redemarrer,
  capturer,
  quitter,
  courante,
  touches,
  inverser,
  boutons,
  memoire,
  brancher,
  mettreSon,
  changerVitesse,
  pause,
};
