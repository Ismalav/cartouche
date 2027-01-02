// Lance les émulateurs avec l'agent de Cartouche à l'intérieur.
const { execFile, spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const agents = require("./agents.cjs");
const { Souci } = require("../../util.cjs");

const BIBLIOTHEQUE = path
  .join(__dirname, "..", "..", "..", "agent.dylib")
  .replace("app.asar" + path.sep, "app.asar.unpacked" + path.sep);

const executer = (programme, args) =>
  new Promise((resoudre) =>
    execFile(programme, args, { maxBuffer: 64 << 20 }, (erreur, sortie) =>
      resoudre({ bon: !erreur, sortie: String(sortie) }),
    ),
  );

function lancer(fichier, args, options) {
  if (!fs.existsSync(BIBLIOTHEQUE))
    throw new Souci("Il manque un fichier à Cartouche pour lancer les jeux. Réinstalle-le.");
  const agent = new agents.Agent();
  const processus = spawn(fichier, args, {
    ...options,
    env: { ...options.env, CARTOUCHE_AGENT: agent.chemin, DYLD_INSERT_LIBRARIES: BIBLIOTHEQUE },
  });
  agents.suivre(processus, agent);
  return processus;
}

/** melonDS ignore SIGTERM sur Mac : on passe par l'agent, et SIGKILL reste pour un programme figé. */
const forcer = (processus) => processus.kill("SIGKILL");

async function arreter(processus) {
  const agent = agents.de(processus.pid);
  if (!(await agent?.demander("quitter"))) forcer(processus);
}

/** La pile du fil principal d'un programme figé. Le relevé complet va dans « fichier ». */
async function examiner(processus, fichier) {
  const { bon } = await executer("/usr/bin/sample", [
    String(processus.pid),
    "1",
    "-mayDie",
    "-file",
    fichier,
  ]);
  if (!bon) return null;
  const texte = fs.readFileSync(fichier, "utf8");
  const debut = texte.indexOf("main-thread");
  if (debut < 0) return null;
  const pile = texte.slice(debut).split("\n").slice(1);
  const fin = pile.findIndex((ligne) => /^\s{4}\d+ Thread|^\s*$/.test(ligne));
  return pile
    .slice(0, fin < 0 ? undefined : fin)
    .slice(-12)
    .map((ligne) => ligne.replace(/^[\s+!:|]*\d+ /, "").trim())
    .join("\n");
}

/** Le dossier de l'application, quand il ne s'écrit pas comme son programme. */
const APPLICATIONS = { azahar: "Azahar" };

module.exports = {
  exe: (nom) => path.join(`${APPLICATIONS[nom] ?? nom}.app`, "Contents", "MacOS", nom),
  /** Un outil compilé avec Cartouche. */
  outil: (nom) => nom,
  /** melonDS cherche ses données à côté de son application, pas à l'intérieur. */
  portable: () => "portable",
  /**
   * melonDS plante parfois en se fermant : il compile du code pour la DS, et Qt fait de même, sur le même
   * fil, pour ses expressions régulières. Sans la compilation de Qt, le plantage disparaît.
   */
  envMelon: { QT_ENABLE_REGEXP_JIT: "0" },
  /** Les deux autres façons de lire une manette, propres au Mac. */
  envMgba: { SDL_JOYSTICK_MFI: "0", SDL_JOYSTICK_IOKIT: "0" },
  /** Le plein écran de macOS mettrait le jeu dans un bureau à part. L'agent retire déjà la bordure. */
  pleinEcranMgba: 0,
  pleinEcranAzahar: false,
  ouvert: async (fichier) => (await executer("/usr/bin/pgrep", ["-x", path.basename(fichier)])).bon,
  lancer,
  arreter,
  forcer,
  examiner,
};
