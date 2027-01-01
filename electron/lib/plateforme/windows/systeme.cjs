const { execFile } = require("child_process");
const os = require("os");
const path = require("path");

const executer = (programme, args) =>
  new Promise((resoudre, non) =>
    execFile(programme, args, { windowsHide: true }, (erreur) => (erreur ? non(erreur) : resoudre())),
  );

module.exports = {
  nom: "Windows",
  version: () => os.release(),
  base: () => path.join(process.env.LOCALAPPDATA || os.homedir(), "Cartouche"),
  /** Là où les autres émulateurs rangent leurs données. */
  donnees: () => process.env.APPDATA ?? path.join(os.homedir(), "AppData", "Roaming"),
  retroarch: (donnees) => [
    path.join(donnees, "RetroArch", "saves"),
    "C:\\RetroArch-Win64\\saves",
    "C:\\RetroArch\\saves",
  ],
  discord: () => "\\\\.\\pipe\\discord-ipc-",
  /** L'installateur d'une version de Cartouche. */
  installateur: {
    nom: (version) => `Installer-Cartouche-${version}.exe`,
    motif: /^Installer-Cartouche-.*\.exe$/i,
  },
  memoireLibre: () => os.freemem(),
  /** Java reçoit ses arguments dans l'encodage Windows d'Europe de l'Ouest. */
  lisibleParJava: (chemin) => !/[^\u0000-\u00ff]/.test(chemin),
  extraire: (archive, vers) =>
    executer(path.join(process.env.SystemRoot, "System32", "tar.exe"), ["-xf", archive, "-C", vers]),
};
