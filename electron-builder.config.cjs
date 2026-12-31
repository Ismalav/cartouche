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
  asarUnpack: ["electron/outil-cartouche.jar", "electron/outil-banque.exe", "**/*.node"],
  electronLanguages: ["fr", "en-US"],
  mac: {
    target: [{ target: "dmg", arch: ["arm64"] }],
    icon: "build/icon.png",
    category: "public.app-category.games",
    // Sans certificat Apple, une signature locale : un Mac Apple Silicon refuse un programme sans signature.
    ...(process.env.CSC_LINK || process.env.CSC_NAME ? {} : { identity: "-", hardenedRuntime: false }),
    artifactName: "Cartouche-${version}-mac-${arch}.${ext}",
  },
  win: { target: ["dir"], icon: "build/icon.ico" },
  afterPack: async (c) => {
    if (c.electronPlatformName !== "win32") return;
    for (const f of ["dxcompiler.dll", "dxil.dll"]) fs.rmSync(path.join(c.appOutDir, f), { force: true });
  },
};
