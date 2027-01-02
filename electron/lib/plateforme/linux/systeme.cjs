const os = require("os");
const path = require("path");
const appimage = require("../../linux/appimage.cjs");
const archives = require("../../linux/archives.cjs");

const donnees = () => process.env.XDG_DATA_HOME || path.join(os.homedir(), ".local", "share");

/** Une appli Flatpak a ses propres dossiers, dans ~/.var/app. */
function autresEmulateurs(maison = os.homedir()) {
  const reglages = process.env.XDG_CONFIG_HOME || path.join(maison, ".config");
  const flatpak = path.join(maison, ".var", "app");
  return {
    azahar: [
      ...["azahar-emu", "citra-emu", "lime3ds-emu", "mandarine-emu"].map((nom) => path.join(donnees(), nom)),
      path.join(flatpak, "org.azahar_emu.Azahar", "data", "azahar-emu"),
      path.join(flatpak, "org.citra_emu.citra", "data", "citra-emu"),
      path.join(flatpak, "io.github.lime3ds.Lime3DS", "data", "lime3ds-emu"),
    ],
    retroarch: [
      path.join(reglages, "retroarch", "saves"),
      path.join(flatpak, "org.libretro.RetroArch", "config", "retroarch", "saves"),
    ],
  };
}

module.exports = {
  nom: "Linux",
  version: () => os.release(),
  base: () => path.join(donnees(), "Cartouche"),
  autresEmulateurs,
  /** Le canal est un fichier de la session. Flatpak et Snap ont chacun leur dossier. */
  discord: () =>
    ["", "app/com.discordapp.Discord", "snap.discord"].map((dossier) =>
      path.join(process.env.XDG_RUNTIME_DIR ?? os.tmpdir(), dossier, "discord-ipc-"),
    ),
  /** Cartouche remplace lui-même son AppImage, puis la rouvre. */
  installateur: {
    nom: (version) => `Cartouche-${version}.AppImage`,
    motif: /^Cartouche-.*\.AppImage$/i,
    possible: () => !!process.env.APPIMAGE,
    preparer(fichier) {
      appimage.remplacer(fichier, process.env.APPIMAGE);
      return appimage.relance(process.env.APPIMAGE, process.pid);
    },
  },
  antivirus: false,
  memoireLibre: () => os.freemem(),
  extraire: archives.extraire,
  ouvrirArchive: archives.ouvrir,
};
