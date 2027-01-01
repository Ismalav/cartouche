const { execFile, execFileSync } = require("child_process");
const os = require("os");
const path = require("path");

const donnees = () => path.join(os.homedir(), "Library", "Application Support");

/** macOS garde peu de mémoire vide : ce qu'il peut rendre aussitôt compte aussi. */
function memoireLibre() {
  try {
    const texte = execFileSync("/usr/bin/vm_stat", { encoding: "utf8" });
    const page = Number(/page size of (\d+)/.exec(texte)[1]);
    const pages = ["free", "inactive", "speculative", "purgeable"].map((nom) =>
      Number(new RegExp(`Pages ${nom}:\\s+(\\d+)`).exec(texte)?.[1] ?? 0),
    );
    return page * pages.reduce((a, b) => a + b, 0);
  } catch {
    return os.freemem();
  }
}

module.exports = {
  nom: "macOS",
  version: () => process.getSystemVersion?.() ?? os.release(),
  base: () => path.join(donnees(), "Cartouche"),
  donnees,
  retroarch: (dossier) => [
    path.join(dossier, "RetroArch", "saves"),
    path.join(os.homedir(), "Documents", "RetroArch", "saves"),
  ],
  discord: () => path.join(os.tmpdir(), "discord-ipc-"),
  /** Aucune version n'est encore publiée pour Mac. */
  installateur: null,
  memoireLibre,
  /** Java lit tous les noms. macOS écrit d'ailleurs souvent « é » en deux caractères. */
  lisibleParJava: () => true,
  /** ditto garde les liens et les droits dont une application a besoin. */
  extraire: (archive, vers) =>
    new Promise((resoudre, non) =>
      execFile("/usr/bin/ditto", ["-x", "-k", archive, vers], (erreur) =>
        erreur ? non(erreur) : resoudre(),
      ),
    ),
};
