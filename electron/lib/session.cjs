// Lance l'émulateur d'une run et le pilote : Azahar pour la 3DS, melonDS pour la DS, mGBA pour la GBA et les Game Boy.
// Une seule partie à la fois.
const fs = require("fs");
const path = require("path");
const { EventEmitter } = require("events");
const rom = require("./rom.cjs");
const runs = require("./runs.cjs");
const journal = require("./journal.cjs");
const qt = require("./qtconfig.cjs");
const cadre = require("./cadre.cjs");
const fermeture = require("./fermeture.cjs");
const { programme, systeme } = require("./plateforme/index.cjs");
const azahar = require("./azahar.cjs");
const melon = require("./melon.cjs");
const fulldex = require("./fulldex.cjs");
const fulldexGba = require("./fulldex-gba.cjs");
const mgba = require("./mgba.cjs");
const sante = require("./sante.cjs");
const { unSeulEcran } = require("./plan.cjs");
const { Souci, attendre, horodatage } = require("./util.cjs");
const { t } = require("./langue.cjs");

const ev = new EventEmitter();
let partie = null; // { run, pilote, proc, pret, occupe, finVoulue, menu, image, dispo, inverse, attente }
let hote = null; // { fen, fiche(run) } : la fenêtre qui accueille le jeu. Absente dans les essais du moteur.

const accueillir = (h) => {
  hote = h;
};

const PILOTES = { "3ds": azahar, ds: melon, gba: mgba, gbc: mgba.pour("gbc"), gb: mgba.pour("gb") };
/** « large » : le joueur veut ce jeu en grand, dans FullDex. */
const piloteDe = (run, large = false) =>
  (large && [fulldex, fulldexGba].find((x) => x.connait(run.titre))) || PILOTES[rom.consoleDe(run.jeu)];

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

/** La taille de l'image d'Azahar quand le petit écran est posé dedans, ou null pour les autres consoles. */
const surfaceIncrustee = (run, pilote) =>
  hote && pilote.console === "3ds"
    ? cadre.surface(hote.fen, { console: "3ds", disposition: "incruste", fiche: hote.fiche(run) })
    : null;

/** Un état fait par l'autre émulateur DS est illisible ici. */
function verifierMoteur(run, etat, { nom, moteur }) {
  if (!runs.estDuMoteur(run, etat, moteur))
    throw new Souci(
      t`${nom} ne peut pas lire cette sauvegarde instantanée. Change l'affichage du jeu pour la charger.`,
    );
}

async function demarrer(run, origine, { etat = null, large, ...choix } = {}) {
  const pilote = piloteDe(run, large);
  const fichier = path.join(pilote.dossier(), pilote.exe);
  if (await programme.ouvert(fichier))
    throw new Souci(t`${pilote.nom} est déjà ouvert. Ferme-le, puis relance la partie.`);
  if (runs.empreinteMod(run.id, run.titre) !== run.mod)
    throw new Souci(
      "Les fichiers randomisés de cette run ont été modifiés ou sont incomplets. Le jeu n'a pas été lancé, pour protéger tes sauvegardes.",
    );
  if (etat !== null) {
    runs.verifierEtat(run, etat);
    verifierMoteur(run, etat, pilote);
  }
  const jeu = pilote.rom(run, origine);
  const { son = true, volume = 45 } = choix;
  brancher(run, pilote);
  const surface = surfaceIncrustee(run, pilote);
  const prepare = await pilote.preparer(run, jeu, { ...choix, etat, ...(surface && { surface }) });
  // La reprise automatique n'est valable qu'après un retour au menu : sinon elle pourrait être plus
  // vieille que la sauvegarde du jeu.
  run = runs.modifier(run.id, { jouee: Date.now(), reprise: false });
  const proc = programme.lancer(fichier, pilote.args(jeu, !!hote, { run, etat }), {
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
    sante: sante.nouvelle(),
    surface,
    ...prepare,
  };
  const moi = partie;
  proc.once("error", () =>
    finir(
      moi,
      systeme.antivirus
        ? t`${pilote.nom} n'a pas pu démarrer. Ton antivirus l'a peut-être bloqué.`
        : t`${pilote.nom} n'a pas pu démarrer.`,
    ),
  );
  journal.noter(pilote.nom, "lancé pour", run.jeu, prudent(choix));
  journal.noter(etat === null ? "Depuis la sauvegarde du jeu" : `Depuis ${nomEtat(etat)}`);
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
  if (hote) cadre.accueillir(hote.fen);
  while (hote && partie === moi) {
    const fenetres = await moi.pilote.fenetres(moi, () => partie === moi);
    if (fenetres) {
      if (partie === moi)
        cadre.attacher(fenetres, hote.fen, () => ({
          disposition: moi.dispo,
          fiche: hote.fiche(moi.run),
          console: moi.pilote.console,
          entier: moi.pilote.cadre === "entier",
          inverse: moi.inverse,
          opengl: moi.rendu === "opengl",
        }));
      return;
    }
    await attendre(40);
  }
}

function finir(moi, erreur) {
  if (partie !== moi) return;
  partie = null;
  cadre.oublier();
  moi.pilote.fini(moi.run, moi);
  ev.emit("fin", erreur, moi.run.id, moi.rendu);
}

/** Le journal garde de quoi distinguer un jeu figé d'un émulateur ou d'une carte graphique en panne. */
function surveillerSante(moi, mesures, maintenant) {
  const change = sante.suivre(moi.sante, mesures, maintenant);
  if (!change) return;
  const images = `jeu ${mesures.fpsJeu.toFixed(1)}, console ${mesures.fpsSysteme.toFixed(1)}`;
  const titres = { fige: "Jeu figé", repart: "Le jeu repart", releve: "Images par seconde" };
  journal.noter(`${titres[change]} : ${images}, vitesse x${moi.vitesse}`);
  if (change === "fige") ev.emit("fige", runs.derniereSauvegarde(moi.run, moi.pilote.moteur) !== null);
}

/** Passé ce délai, le jeu est montré même si Cartouche n'arrive pas à le lire. */
const DEMARRAGE_MAX = 60_000;

async function suivre(moi, etat) {
  const debut = Date.now();
  let dernier = 0;
  while (partie === moi) {
    const mesures = await moi.pilote.mesures(moi);
    if (partie !== moi) return;
    const maintenant = Date.now();
    const tropLong = !moi.pret && maintenant - debut > DEMARRAGE_MAX;
    if ((mesures?.marche || tropLong) && (!hote || cadre.actif())) {
      if (!moi.pret) {
        if (tropLong) journal.noter(moi.pilote.nom, "montré sans avoir pu être lu");
        moi.pret = true;
        if (cadre.actif()) cadre.montrer();
        ev.emit("maj");
        if (etat !== null) {
          await attendre(1500);
          if (partie === moi) await lireEtat(etat).catch((e) => ev.emit("souci", e.message));
        }
        verifierIncruste();
      } else if (dernier) {
        verifierIncruste();
        if (!moi.menu && !moi.occupe) surveillerSante(moi, mesures, maintenant);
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

/** Fait tourner le jeu le temps d'une action demandée dans le menu, ou pendant une pause. */
async function enMarche(action, { rester }) {
  const moi = partie;
  const arrete = moi?.pret && !moi.occupe && (moi.menu || (await enPauseSure()));
  if (!arrete) return action();
  await reveiller();
  try {
    return await action();
  } finally {
    if (partie === moi && rester) {
      await basculerPause();
      await attendre(80);
      if (moi.menu && hote) cadre.reprendre(hote.fen);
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
  moi.menuComplet = false;
  if (!(await enPause())) {
    moi.image = await moi.pilote.capture(moi).catch(() => null);
    if (partie !== moi) return false;
    await basculerPause();
    await attendre(80);
  }
  await cadre.cacher();
  if (partie !== moi) return false;
  moi.menuComplet = true;
  cadre.reprendre(hote.fen);
  ev.emit("maj");
  return true;
}

/** Reprendre avant la fin de l'ouverture laisserait le jeu caché. */
async function reprendre() {
  const moi = partie;
  if (!moi?.menu || !moi.menuComplet) return;
  await cadre.montrer();
  await reveiller();
  if (partie !== moi) return;
  moi.menu = false;
  ev.emit("maj");
}

const suivante = (disposition) => {
  const toutes = Object.keys(qt.DISPOSITIONS);
  return toutes[(toutes.indexOf(disposition) + 1) % toutes.length];
};

/** Azahar a reçu les places au lancement : elles sont fausses si la fenêtre a changé de taille. */
function incrustePossible() {
  if (!partie.surface) return true;
  const { l, h } = surfaceIncrustee(partie.run, partie.pilote);
  return Math.abs(l - partie.surface.l) <= 2 && Math.abs(h - partie.surface.h) <= 2;
}

/** L'émulateur ne sait que passer à la disposition suivante : on avance jusqu'à la bonne. */
function avancerJusqua(voulue) {
  while (partie.dispo !== voulue) {
    envoyer("disposition");
    partie.dispo = suivante(partie.dispo);
  }
}

function basculerEcrans() {
  envoyer("inverser");
  partie.inverse = !partie.inverse;
}

function montrerEcrans() {
  cadre.poser(true);
  ev.emit("maj");
}

function choisirDisposition(voulue) {
  if (!partie?.pret || !Object.hasOwn(qt.DISPOSITIONS, voulue)) return;
  partie.incrusteAuRetour = false;
  if (voulue === "incruste" && !incrustePossible()) {
    ev.emit("souci", "Relance le jeu pour poser le petit écran dans l'image à cette taille.");
    voulue = "large";
  }
  avancerJusqua(voulue);
  if (voulue === "incruste" && partie.surface && partie.inverse) basculerEcrans();
  montrerEcrans();
}

function changerDisposition() {
  if (!partie?.pret) return;
  const voulue = suivante(partie.dispo);
  choisirDisposition(voulue === "incruste" && !incrustePossible() ? suivante(voulue) : voulue);
}

/**
 * Azahar étirerait les écrans échangés dans des places faites pour l'autre : le temps de l'échange, le
 * petit écran quitte l'image.
 */
function inverser() {
  if (!partie?.pret) return;
  const quitte = partie.dispo === "incruste" && !!partie.surface;
  const revient = partie.incrusteAuRetour && incrustePossible();
  if (quitte) avancerJusqua("large");
  basculerEcrans();
  if (revient) avancerJusqua("incruste");
  partie.incrusteAuRetour = quitte;
  montrerEcrans();
}

/** Après un changement de taille de la fenêtre ou de la fiche. */
function verifierIncruste() {
  if (partie.finVoulue || partie.menu || !cadre.actif()) return;
  if (partie.dispo === "incruste" && !incrustePossible()) choisirDisposition("incruste");
}

const sauver = (n) => enMarche(() => ecrireEtat(n), { rester: true });

/** Un état d'un autre émulateur ne compte pas : celui-ci ne sait pas le lire. */
const derniereSauvegarde = () => partie && runs.derniereSauvegarde(partie.run, partie.pilote.moteur);

async function charger(emplacement) {
  if (partie) {
    runs.verifierEtat(partie.run, emplacement);
    verifierMoteur(partie.run, emplacement, partie.pilote);
  }
  await enMarche(() => lireEtat(emplacement), { rester: false });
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
  const fait = await enMarche(
    () =>
      seul(async (moi) => {
        await refuserPause();
        // Un jeu figé n'écoute plus ses boutons : il faut rouvrir l'émulateur.
        return !moi.sante.fige && moi.pilote.redemarrer(moi);
      }),
    { rester: false },
  );
  if (fait) quitterMenu();
  return fait;
}

const nomEtat = (emplacement) =>
  emplacement === runs.REPRISE ? "la reprise automatique" : `l'emplacement ${emplacement}`;

/** Note au journal comment l'action s'est passée, et en combien de temps. */
async function noterAction(titre, action) {
  const debut = Date.now();
  const noter = (issue) =>
    journal.noter(`${titre} : ${issue}, ${((Date.now() - debut) / 1000).toFixed(1)} s`);
  try {
    const resultat = await action();
    noter("réussi");
    return resultat;
  } catch (erreur) {
    noter(`raté (${erreur.message})`);
    throw erreur;
  }
}

const ecrireEtat = (emplacement) =>
  noterAction(`Sauvegarde dans ${nomEtat(emplacement)}`, () => garderEtat(emplacement));
const lireEtat = (emplacement) =>
  noterAction(`Chargement de ${nomEtat(emplacement)}`, () => reprendreEtat(emplacement));

async function garderEtat(emplacement) {
  return seul(async (moi) => {
    await refuserPause();
    if (moi.sante.fige)
      throw new Souci(
        "Le jeu est figé : cette sauvegarde le serait aussi. Charges-en une autre, ou redémarre le jeu.",
      );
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
    runs.noterEtat(moi.run, emplacement, png, moi.pilote.moteur);
    ev.emit("maj");
  });
}

async function reprendreEtat(emplacement) {
  return seul(async (moi) => {
    await refuserPause();
    runs.verifierEtat(moi.run, emplacement);
    let bon = false;
    try {
      bon = await moi.pilote.charger(moi, emplacement);
    } catch {}
    if (!bon) throw new Souci(t`${moi.pilote.nom} a refusé de charger cette sauvegarde.`);
    moi.sante = sante.nouvelle();
  });
}

async function capturer(dossier) {
  if (!partie?.pret) throw new Souci("Le jeu n'est pas encore prêt.");
  // Azahar ne donne pas d'image pendant une pause.
  if (partie.pilote.console === "3ds") await refuserPause();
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

function mettreSon(actif) {
  if (!partie?.pret || partie.muet === !actif || process.env.CARTOUCHE_MUET) return;
  envoyer("son", actif);
  partie.muet = !actif;
}

function mettreVolume(volume) {
  if (!partie) return;
  partie.volume = volume;
  if (partie.pret && !process.env.CARTOUCHE_MUET) envoyer("volume");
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
  if (moi.sante.fige && reprise)
    ev.emit("souci", "Le jeu était figé : il repartira de ta dernière sauvegarde, pas de cet instant.");
  else if (moi.pret && reprise && !(r.finie && runs.estEphemere(r))) {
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
  await fermeture.suivre({ nom: moi.pilote.nom, processus: moi.proc, ouvert: () => partie === moi });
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
    fiche: !!hote?.fiche(partie.run),
    disposition: partie.dispo,
    inverse: partie.inverse,
    console: partie.pilote.console,
    unEcran: unSeulEcran(partie.pilote.console) || partie.pilote.cadre === "entier",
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
  derniereSauvegarde,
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
