// Où prendre chaque outil pour Linux. Une AppImage se déplie dans « squashfs-root ».
module.exports = {
  azahar: {
    url: "https://github.com/azahar-emu/azahar/releases/download/2127.1.1/azahar.AppImage",
    sha256: "0338235f2391744ec4ce11b624e5d4b1ff59b344175f91d5e7d7c2c65fd59641",
    racine: "squashfs-root",
    temoin: "usr/bin/azahar",
  },
  melonds: {
    url: "https://github.com/melonDS-emu/melonDS/releases/download/1.1/melonDS-1.1-appimage-x86_64.zip",
    sha256: "bf377420a2e95f2cd2cdda17d5372b51c2534f858b038db9ec6d129554875124",
    racine: "squashfs-root",
    temoin: "usr/bin/melonDS",
  },
  mgba: {
    url: "https://github.com/mgba-emu/mgba/releases/download/0.11.0/mGBA-0.11.0-appimage-x64.appimage",
    sha256: "add8e82fadc264245ac2d20c957f4cc779cf60e0603df1bfe2edb051f85b430a",
    racine: "squashfs-root",
    temoin: "usr/bin/mgba-qt",
    effets: "share/mgba/shaders",
  },
  fvx: {
    url: "https://github.com/upr-fvx/universal-pokemon-randomizer-fvx/releases/download/vFVX1.6.3/UPR_FVX-v1_6_3-Linux_x86.zip",
    sha256: "2a84f84d68be25dab1584000ab68587c435b330ab2225ea18ffe330e4909587e",
    racine: "",
    temoin: "UPR-FVX.jar",
    java: "java/bin/java",
    argsJava: [],
    /** Son zip ne garde pas le droit de les lancer. */
    programmes: ["java/bin/java", "java/lib/jspawnhelper"],
  },
};
