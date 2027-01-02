const { execFile, execFileSync } = require("child_process");
const fs = require("fs");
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

const executer = (programme, args) =>
  new Promise((resoudre, non) => execFile(programme, args, (erreur) => (erreur ? non(erreur) : resoudre())));

/** Une image disque (.dmg) se reconnaît à sa fin, quel que soit le nom du fichier. */
async function estImageDisque(fichier) {
  const f = await fs.promises.open(fichier);
  try {
    const { size } = await f.stat();
    const { buffer } = await f.read(Buffer.alloc(4), 0, 4, Math.max(0, size - 512));
    return buffer.toString("latin1") === "koly";
  } finally {
    await f.close();
  }
}

/** L'image est montée le temps de la copie, sans apparaître dans le Finder. Son raccourci ne sert à rien. */
async function copierImage(image, vers) {
  const volume = fs.mkdtempSync(path.join(os.tmpdir(), "cartouche-image-"));
  try {
    await executer("/usr/bin/hdiutil", ["attach", "-nobrowse", "-readonly", "-mountpoint", volume, image]);
    try {
      for (const x of fs.readdirSync(volume, { withFileTypes: true }))
        if (!x.isSymbolicLink() && !x.name.startsWith("."))
          await executer("/usr/bin/ditto", [path.join(volume, x.name), path.join(vers, x.name)]);
    } finally {
      await executer("/usr/bin/hdiutil", ["detach", "-force", volume]);
    }
  } finally {
    fs.rmdirSync(volume);
  }
}

/** ditto garde les liens et les droits dont une application a besoin. */
const extraire = async (archive, vers) =>
  (await estImageDisque(archive))
    ? copierImage(archive, vers)
    : executer("/usr/bin/ditto", ["-x", "-k", archive, vers]);

module.exports = {
  nom: "macOS",
  version: () => process.getSystemVersion?.() ?? os.release(),
  base: () => path.join(donnees(), "Cartouche"),
  autresEmulateurs: () => ({
    azahar: ["Azahar", "Citra", "Lime3DS", "Mandarine"].map((nom) => path.join(donnees(), nom)),
    retroarch: [
      path.join(donnees(), "RetroArch", "saves"),
      path.join(os.homedir(), "Documents", "RetroArch", "saves"),
    ],
  }),
  discord: () => [path.join(os.tmpdir(), "discord-ipc-")],
  /** Aucune version n'est encore publiée pour Mac. */
  installateur: null,
  memoireLibre,
  antivirus: false,
  extraire,
  ouvrirArchive: extraire,
};
