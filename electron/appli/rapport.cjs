// Le rapport de bug : un fichier texte posé sur le Bureau, que le joueur relit et envoie s'il le veut.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { app, powerMonitor, screen, shell } = require("electron");
const azahar = require("../lib/azahar.cjs");
const chemins = require("../lib/chemins.cjs");
const journal = require("../lib/journal.cjs");
const rom = require("../lib/rom.cjs");
const runs = require("../lib/runs.cjs");
const session = require("../lib/session.cjs");
const { outils } = require("../lib/outils.cjs");
const { t } = require("../lib/langue.cjs");
const { plantage, programme, systeme } = require("../lib/plateforme/index.cjs");
const { attendre, horodatage } = require("../lib/util.cjs");
const commun = require("./commun.cjs");
const { graphismesDe } = require("./graphismes.cjs");
const { jeux } = require("./jeux.cjs");
const { dire } = require("./messages.cjs");
const { PERMIS, langueVoulue, reglages } = require("./reglages.cjs");

/** « 32.0.15.6094 » : un pilote ancien explique beaucoup d'images figées et d'arrêts. */
async function pilotesGraphiques() {
  const { gpuDevice = [] } = await app.getGPUInfo("basic").catch(() => ({}));
  return gpuDevice.filter((x) => x.driverVersion).map((x) => x.driverVersion);
}

const sinon = (contenu, absent) => contenu || absent;
const enGo = (octets) => `${(octets / 2 ** 30).toFixed(1)} Go`;

function ordinateur() {
  const ecrans = screen
    .getAllDisplays()
    .map(
      (x) =>
        `${x.size.width}x${x.size.height}, ${Math.round(x.displayFrequency)} Hz, échelle ${x.scaleFactor}`,
    );
  const disque = fs.statfsSync(chemins.base);
  return [
    `Cartouche ${app.getVersion()}, ${langueVoulue()}`,
    `${systeme.nom} ${systeme.version()}`,
    `Processeur : ${os.cpus()[0]?.model.trim()}`,
    `Mémoire : ${enGo(os.totalmem())}, libre ${enGo(systeme.memoireLibre())}`,
    `Carte graphique : ${commun.carte?.nom ?? "inconnue"} (${commun.carte?.rendu ?? "?"})`,
    `Pilote graphique : ${sinon(commun.pilotes.join(" ; "), "inconnu")}`,
    `Écrans : ${ecrans.join(" ; ")}`,
    `Disque : ${enGo(disque.bavail * disque.bsize)} libres`,
    `Manette : ${commun.manette ? "utilisée" : "pas utilisée"}, Xbox ${ouiNon(commun.manettes.xbox)}, autre ${ouiNon(commun.manettes.autre)}`,
    `Cartouche ouvert depuis ${duree(process.uptime() * 1000)}, PC allumé depuis ${duree(os.uptime() * 1000)}`,
  ];
}

function reglagesChoisis() {
  const choisis = reglages();
  return [...Object.keys(PERMIS), "volume"].map((cle) => `${cle} : ${choisis[cle]}`);
}

const ouiNon = (vrai) => (vrai ? "oui" : "non");

function duree(ms) {
  const minutes = Math.round(ms / 60_000);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}
const ilYA = (date) => `il y a ${duree(Date.now() - date)}`;

/** Les runs n'y sont pas nommées : leur nom est au joueur. */
function sesJeux() {
  return jeux().map((jeu) => {
    const siennes = runs.lister().filter((run) => run.jeu === jeu.cle);
    const image = Object.entries(graphismesDe(jeu.cle))
      .map(([nom, valeur]) => `${nom} ${valeur}`)
      .join(", ");
    return `${jeu.cle} (${jeu.titre}), ${jeu.intacte ? "d'origine" : jeu.libre ? "jeu libre" : "modifié"}, empreinte ${jeu.empreinte?.slice(0, 12)}, ${siennes.length} parties, ${image}`;
  });
}

/** La date du dernier fichier écrit par le jeu lui-même, ou null. */
function sauvegardeDuJeu(run) {
  const dates = ["sdmc", "saves"].flatMap((nom) => {
    const dossier = path.join(runs.dossierUser(run.id), nom);
    if (!fs.existsSync(dossier)) return [];
    return fs
      .readdirSync(dossier, { recursive: true, withFileTypes: true })
      .filter((fichier) => fichier.isFile())
      .map((fichier) => fs.statSync(path.join(fichier.parentPath, fichier.name)).mtimeMs);
  });
  return dates.length ? Math.max(...dates) : null;
}

const PARTIES_MONTREES = 3;
const joueesRecemment = () =>
  runs
    .lister()
    .filter((run) => run.jouee)
    .sort((a, b) => b.jouee - a.jouee);

/** Ce que la dernière sauvegarde permet de retrouver, et si la partie a des réglages particuliers. */
function dernieresParties() {
  const parties = joueesRecemment().slice(0, PARTIES_MONTREES);
  if (!parties.length) return ["aucune"];
  return parties.flatMap((run) => {
    const duJeu = sauvegardeDuJeu(run);
    const etats = runs
      .emplacements(run)
      .map(({ n, date, moteur }) => `${n} ${ilYA(date)}${moteur ? ` (${moteur})` : ""}`);
    return [
      `${run.jeu}, lancée ${ilYA(run.jouee)}, ${duree(run.temps ?? 0)} de jeu, ${run.options ? "randomisée" : "non randomisée"}`,
      `  strict ${ouiNon(run.strict)}, IronMon ${ouiNon(runs.estIronmon(run.options))}, finie ${ouiNon(run.finie)}, mods ${run.mods?.length ?? 0}`,
      `  sauvegarde du jeu : ${duJeu ? ilYA(duJeu) : "aucune"}`,
      `  sauvegardes instantanées : ${sinon(etats.join(", "), "aucune")}`,
    ];
  });
}

const partieEnCours = () => {
  const courante = session.courante();
  if (!courante) return ["aucune"];
  const { run: _run, pid: _pid, ...visible } = courante;
  const run = runs.obtenir(courante.run);
  return [`${run.jeu} ${JSON.stringify({ ...visible, mods: run.mods })}`];
};

function erreursAzahar() {
  const derniere = joueesRecemment().find((run) => rom.consoleDe(run.jeu) === "3ds");
  if (!derniere) return ["aucune partie 3DS"];
  const fichier = azahar.journal(derniere);
  return [sinon(journal.erreursDe(fichier), "aucune erreur"), "Fin de son journal :", journal.finDe(fichier)];
}

/** Une partie illisible est justement une raison d'envoyer un rapport : les autres sont écrites quand même. */
function rubrique(titre, lire) {
  let lignes;
  try {
    lignes = lire();
  } catch (erreur) {
    lignes = [`illisible : ${journal.sansNoms(erreur.message)}`];
  }
  return `== ${titre} ==\n${lignes.join("\n")}`;
}

const A_REMPLIR = [
  "Ce que je faisais : ",
  "Ce qui s'est passé : ",
  "Ça arrive à chaque fois, ou une seule fois : ",
];

function texte() {
  return [
    `Rapport de Cartouche, ${horodatage()}`,
    rubrique("À remplir", () => A_REMPLIR),
    rubrique("Ordinateur", ordinateur),
    rubrique("Réglages", reglagesChoisis),
    rubrique("Émulateurs", () => Object.values(outils).map(({ nom, version }) => `${nom} ${version}`)),
    rubrique("Jeux", sesJeux),
    rubrique("Partie en cours", partieEnCours),
    rubrique("Dernières parties", dernieresParties),
    rubrique("Erreurs d'Azahar", erreursAzahar),
    rubrique("Journal", () => [journal.relire()]),
  ].join("\n\n");
}

function ecrire() {
  const fichier = path.join(app.getPath("desktop"), `Rapport Cartouche ${horodatage()}.txt`);
  fs.writeFileSync(fichier, "\ufeff" + texte().replace(/\r?\n/g, "\r\n"));
  return fichier;
}

const creer = () => shell.showItemInFolder(ecrire());

const PROGRAMMES = ["azahar", "melonDS", "mGBA", "Cartouche"].map(programme.exe);
/** Le système met quelques secondes à noter un arrêt. */
const DELAI_SYSTEME = 6000;

/** Ajoute au rapport le fichier que le système accuse, s'il en accuse un. */
async function completer(fichier) {
  await attendre(DELAI_SYSTEME);
  const arrets = await plantage.recents(PROGRAMMES);
  if (!arrets.length || !fs.existsSync(fichier)) return;
  const lignes = arrets.map((x) => `${x.programme} : ${x.module} ${x.version}, code ${x.code}`);
  journal.noter(`Vu par ${systeme.nom} :`, lignes.join(" ; "));
  fs.appendFileSync(fichier, `\r\n\r\n== Vu par ${systeme.nom} ==\r\n${lignes.join("\r\n")}`);
}

const ECART_MIN = 60_000;
let dernier = 0;

/** Après un plantage, sans rien demander. Vrai si un rapport de ce plantage est sur le Bureau. */
function creerSeul() {
  if (Date.now() - dernier < ECART_MIN) return true;
  try {
    completer(ecrire()).catch((erreur) => journal.noter("Rapport incomplet :", erreur));
    dernier = Date.now();
    return true;
  } catch (erreur) {
    journal.noter("Rapport impossible :", erreur);
    return false;
  }
}

const avecRapport = (message) =>
  creerSeul() ? `${t(message)} ${t("Un rapport est sur ton Bureau.")}` : message;

/** Branché avant tout le reste. Une erreur imprévue est notée et dite, sans la boîte d'Electron. */
function surveiller() {
  const afficher = console.error;
  console.error = (...morceaux) => {
    journal.noter("Erreur :", ...morceaux);
    afficher(...morceaux);
  };
  app.whenReady().then(() => {
    powerMonitor.on("suspend", () => journal.noter("Le PC se met en veille"));
    powerMonitor.on("resume", () => journal.noter("Le PC sort de veille"));
  });
  let dejaDite = false;
  const imprevue = (erreur) => {
    console.error("Imprévu :", erreur);
    // Une panne qui se répète ne doit pas remplir le Bureau.
    if (dejaDite) return;
    dejaDite = true;
    dire(avecRapport("Une erreur est arrivée."), "erreur");
  };
  process.on("uncaughtException", imprevue);
  process.on("unhandledRejection", imprevue);
  app.on("child-process-gone", (_e, { type, reason, exitCode }) =>
    journal.noter(`Processus ${type} arrêté : ${reason}, ${exitCode}`),
  );
  app.on("render-process-gone", (_e, _page, { reason, exitCode }) =>
    journal.noter(`Page arrêtée : ${reason}, ${exitCode}`),
  );
  app.on("web-contents-created", (_e, page) =>
    page.on("console-message", ({ level, message, lineNumber }) => {
      if (level === "error") journal.noter(`Page, ligne ${lineNumber} : ${message}`);
    }),
  );
}

/** Une fois sûr d'être le seul Cartouche ouvert. */
function commencer() {
  const brutal = journal.arretBrutal();
  if (brutal) commun.fen.webContents.once("did-finish-load", () => setTimeout(direArret, 1500));
  const fermer = () => journal.noter(journal.FERME);
  app.once("quit", fermer);
  commun.fen.once("session-end", fermer);
  if (!brutal) journal.noter(journal.OUVERT, app.getVersion());
}

function direArret() {
  dire(avecRapport("Cartouche s'était arrêté d'un coup."), "erreur");
  journal.noter(journal.OUVERT, app.getVersion());
}

/** Les moments d'une partie qui aident à comprendre un souci. */
function suivrePartie() {
  let avant = {};
  session.ev.on("maj", () => {
    const partie = session.courante();
    if (!partie) return;
    const { console: machine, pret, vitesse, menu, integre, fin } = partie;
    const moment = { console: machine, pret, vitesse, menu, integre, fin };
    const changes = Object.entries(moment).filter(([nom, valeur]) => avant[nom] !== valeur);
    if (changes.length) journal.noter("Partie :", changes.map((x) => x.join(" ")).join(", "));
    avant = moment;
  });
  session.ev.on("fin", (erreur) => {
    avant = {};
    journal.noter("Partie finie", erreur ?? "normalement");
  });
  session.ev.on("souci", (texteDuSouci) => journal.noter("Souci en jeu :", texteDuSouci));
}

module.exports = { avecRapport, commencer, creer, pilotesGraphiques, surveiller, suivrePartie };
