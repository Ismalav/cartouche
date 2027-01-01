const fs = require("fs"),
  path = require("path");
// Sur Mac, tout est déjà dans node_modules : rien à télécharger ni à recompiler.
const surMac = { electronDist: "node_modules/electron/dist", npmRebuild: false };
module.exports = {
  ...(process.platform === "darwin" ? surMac : {}),
  appId: "fr.ismalav.cartouche",
  productName: "Cartouche",
  directories: { output: "release" },
  files: [
    "dist/**",
    "electron/**",
    "package.json",
    "LICENSE",
    "LICENCES-TIERCES.md",
    "!**/node_modules/**/*.{map,ts,mts,cts,md}",
  ],
  // Ces fichiers sont ouverts directement : ils doivent rester hors de l'archive.
  asarUnpack: [
    "electron/outil-cartouche.jar",
    "electron/outil-banque.exe",
    "electron/outil-banque",
    "electron/agent.dylib",
    "**/*.node",
  ],
  electronLanguages: ["fr", "en-US"],
  win: { target: ["dir"], icon: "build/icon.ico" },
  mac: {
    target: ["dir"],
    icon: "build/icon.icns",
    category: "public.app-category.games",
    minimumSystemVersion: "14.0",
    // Signature locale, sans compte Apple. Le « hardened runtime » refuserait alors les bibliothèques
    // d'Electron. Sans lui, aucune autorisation particulière n'est à déclarer.
    identity: "-",
    hardenedRuntime: false,
    gatekeeperAssess: false,
    extendInfo: {
      CFBundleDevelopmentRegion: "fr",
      // macOS pose la question avant d'ouvrir un jeu rangé là.
      NSDownloadsFolderUsageDescription: "Pour lire les jeux que tu y as rangés.",
      NSDocumentsFolderUsageDescription: "Pour lire les jeux que tu y as rangés.",
      NSDesktopFolderUsageDescription: "Pour lire les jeux que tu y as rangés.",
      NSRemovableVolumesUsageDescription: "Pour lire les jeux que tu y as rangés.",
    },
  },
  afterPack: async (c) => {
    for (const f of ["dxcompiler.dll", "dxil.dll"]) fs.rmSync(path.join(c.appOutDir, f), { force: true });
  },
};
