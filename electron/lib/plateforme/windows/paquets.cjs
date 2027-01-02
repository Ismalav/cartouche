// Où prendre chaque outil pour Windows. « temoin » : le fichier qui prouve qu'il est installé. « java » : le
// Java livré avec le randomizer, et ce qu'il lui faut en plus.
module.exports = {
  azahar: {
    url: "https://github.com/azahar-emu/azahar/releases/download/2127.1.1/azahar-windows-msvc-2127.1.1.zip",
    sha256: "8112649fa70d582d3df3659991b369b50278c37782cd2881d52cc462fbad22d1",
    racine: "azahar-windows-msvc-2127.1.1",
    temoin: "azahar.exe",
  },
  melonds: {
    url: "https://github.com/melonDS-emu/melonDS/releases/download/1.1/melonDS-1.1-windows-x86_64.zip",
    sha256: "9f3f8a244103be20b5b657af5b0ed1b2a66bb20a7181476a6d294c9a53d4f8c8",
    racine: "",
    temoin: "melonDS.exe",
  },
  /** N'existe que pour Windows : ailleurs, l'affichage large n'est pas proposé. */
  fulldex: {
    url: "https://github.com/mamesj/fulldex/releases/download/v1.9.3/pokemon-ds-wide-pc-windows-x86_64.zip",
    sha256: "099089214184429922b6e87af98133c3f2885b5374f5aed7851830efd5c5bf06",
    racine: "pokemon-ds-wide",
    temoin: "Pokemon Fulldex.exe",
  },
  mgba: {
    url: "https://github.com/mgba-emu/mgba/releases/download/0.11.0/mGBA-0.11.0-win64.7z",
    sha256: "a8843824ae7bb27ad91f34319e4b7eda1968d3ced6b5ab00d744c20644db033a",
    racine: "mGBA-0.11.0-win64",
    temoin: "mGBA.exe",
    effets: "shaders",
  },
  fvx: {
    url: "https://github.com/upr-fvx/universal-pokemon-randomizer-fvx/releases/download/vFVX1.6.3/UPR_FVX-v1_6_3-Windows.zip",
    sha256: "43bf2badbaa06b35bdab10ef438a1b2db4a78dd66d2683ec3c60e1f18edc60e9",
    racine: "",
    temoin: "UPR-FVX.jar",
    java: "java/bin/java.exe",
    argsJava: [],
  },
};
