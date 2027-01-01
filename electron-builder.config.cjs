const fs = require("fs"),
  path = require("path");
module.exports = {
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
  afterPack: async (c) => {
    for (const f of ["dxcompiler.dll", "dxil.dll"]) fs.rmSync(path.join(c.appOutDir, f), { force: true });
  },
};
