const { execFile } = require("child_process");
const os = require("os");
const path = require("path");

const executer = (programme, args) =>
  new Promise((resoudre, non) =>
    execFile(programme, args, { windowsHide: true }, (erreur) => (erreur ? non(erreur) : resoudre())),
  );

const extraire = (archive, vers) =>
  executer(path.join(process.env.SystemRoot, "System32", "tar.exe"), ["-xf", archive, "-C", vers]);

/** Là où les autres émulateurs rangent leurs sauvegardes. */
function autresEmulateurs() {
  const donnees = process.env.APPDATA ?? path.join(os.homedir(), "AppData", "Roaming");
  return {
    azahar: ["Azahar", "Citra", "Lime3DS", "Mandarine"].map((nom) => path.join(donnees, nom)),
    retroarch: [
      path.join(donnees, "RetroArch", "saves"),
      "C:\\RetroArch-Win64\\saves",
      "C:\\RetroArch\\saves",
    ],
  };
}

module.exports = {
  nom: "Windows",
  version: () => os.release(),
  base: () => path.join(process.env.LOCALAPPDATA || os.homedir(), "Cartouche"),
  autresEmulateurs,
  /** Le début du nom des canaux où Discord peut répondre. */
  discord: () => ["\\\\.\\pipe\\discord-ipc-"],
  /** L'installateur d'une version de Cartouche. */
  installateur: {
    nom: (version) => `Installer-Cartouche-${version}.exe`,
    motif: /^Installer-Cartouche-.*\.exe$/i,
    possible: () => true,
    /** Ce qu'il faut lancer avant de quitter : programme, paramètres et environnement. */
    preparer: (fichier) => [
      fichier,
      [
        "/maj",
        `/pid=${process.pid}`,
        ...(process.env.CARTOUCHE_MAJ_CIBLE ? [`/dossier=${process.env.CARTOUCHE_MAJ_CIBLE}`] : []),
      ],
    ],
  },
  /** Un échec d'installation vient souvent de lui. */
  antivirus: true,
  memoireLibre: () => os.freemem(),
  extraire,
  /** Une archive choisie par le joueur. */
  ouvrirArchive: extraire,
};
