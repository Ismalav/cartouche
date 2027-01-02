// Où prendre chaque outil pour Mac. « preparer » : ce qu'il reste à faire une fois l'outil extrait.
const path = require("path");
const { signer } = require("./signature.cjs");

const JAVA = "java/bin/java";

/** Le randomizer est livré avec son propre Java, un pour chaque processeur. */
const FVX = {
  arm64: {
    fichier: "UPR_FVX-v1_6_3-Mac_ARM.zip",
    sha256: "621de58bc014997cf937e8e9f790f0aff72d2909f6c9c7d4c758ecf679393e98",
  },
  x64: {
    fichier: "UPR_FVX-v1_6_3-Mac_x86.zip",
    sha256: "d7b8eab369a2c6ed10e0ca9fef7c06c1860b22187ebbb1a2d4c13faa2e522a0f",
  },
};
/** Azahar aussi. */
const AZAHAR = {
  arm64: {
    nom: "azahar-macos-arm64-2127.1.1",
    sha256: "d5f8642611be4c6cdff71b77f865ed2bbfca0fff4334df710db90e613edeb67c",
  },
  x64: {
    nom: "azahar-macos-x86_64-2127.1.1",
    sha256: "046ebb3c601f41c480b054c3810768e515f11c6dd3af9d2d968fc3a18a289017",
  },
};
const { fichier, sha256 } = process.arch === "x64" ? FVX.x64 : FVX.arm64;
const azahar = process.arch === "x64" ? AZAHAR.x64 : AZAHAR.arm64;

module.exports = {
  azahar: {
    url: `https://github.com/azahar-emu/azahar/releases/download/2127.1.1/${azahar.nom}.zip`,
    sha256: azahar.sha256,
    racine: azahar.nom,
    temoin: "Azahar.app/Contents/MacOS/azahar",
  },
  melonds: {
    url: "https://github.com/melonDS-emu/melonDS/releases/download/1.1/melonDS-1.1-macOS-universal.zip",
    sha256: "79843a5e5cab93188bd11942bff5440b9505ee91c6f526f7e90c22e3cff6718d",
    racine: "",
    temoin: "melonDS.app/Contents/MacOS/melonDS",
  },
  mgba: {
    url: "https://github.com/mgba-emu/mgba/releases/download/0.11.0/mGBA-0.11.0-macos.dmg",
    sha256: "0b4a94c2db46e8e2471901cde1986e684f5ed5bfcc89531d6f609f749d2208b0",
    racine: "",
    temoin: "mGBA.app/Contents/MacOS/mGBA",
    effets: "mGBA.app/Contents/Resources/shaders",
    preparer: (dossier) => signer(path.join(dossier, "mGBA.app")),
  },
  fvx: {
    url: `https://github.com/upr-fvx/universal-pokemon-randomizer-fvx/releases/download/vFVX1.6.3/${fichier}`,
    sha256,
    racine: "",
    temoin: "UPR-FVX.jar",
    java: JAVA,
    /** Sans cela, Java peut afficher son icône dans le Dock et passer devant le jeu. */
    argsJava: ["-Djava.awt.headless=true"],
    /** L'archive ne le marque pas comme un programme : son lanceur officiel le fait aussi. */
    programmes: [JAVA],
  },
};
