// Téléchargement des outils depuis leurs dépôts officiels, versions et empreintes figées.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFile } = require("child_process");
const chemins = require("./chemins.cjs");
const { Souci, deplacer, insister, nettoyer } = require("./util.cjs");
const { t } = require("./langue.cjs");
const { MAC } = require("./plateforme.cjs");

const outils = {
  azahar: {
    nom: "Azahar",
    version: "2127.1.1",
    licence: "GPL-3.0",
    depot: "https://github.com/azahar-emu/azahar",
    pour: "3ds",
    url: "https://github.com/azahar-emu/azahar/releases/download/2127.1.1/azahar-windows-msvc-2127.1.1.zip",
    sha256: "8112649fa70d582d3df3659991b369b50278c37782cd2881d52cc462fbad22d1",
    racine: "azahar-windows-msvc-2127.1.1",
    temoin: "azahar.exe",
    exe: "azahar.exe",
    mac: {
      url: "https://github.com/azahar-emu/azahar/releases/download/2127.1.1/azahar-macos-arm64-2127.1.1.zip",
      sha256: "d5f8642611be4c6cdff71b77f865ed2bbfca0fff4334df710db90e613edeb67c",
      racine: "azahar-macos-arm64-2127.1.1",
      temoin: "Azahar.app",
      exe: "Azahar.app/Contents/MacOS/azahar",
    },
  },
  melonds: {
    nom: "melonDS",
    version: "1.1",
    licence: "GPL-3.0",
    depot: "https://github.com/melonDS-emu/melonDS",
    pour: "ds",
    url: "https://github.com/melonDS-emu/melonDS/releases/download/1.1/melonDS-1.1-windows-x86_64.zip",
    sha256: "9f3f8a244103be20b5b657af5b0ed1b2a66bb20a7181476a6d294c9a53d4f8c8",
    racine: "",
    temoin: "melonDS.exe",
    exe: "melonDS.exe",
    mac: {
      url: "https://github.com/melonDS-emu/melonDS/releases/download/1.1/melonDS-1.1-macOS-universal.zip",
      sha256: "79843a5e5cab93188bd11942bff5440b9505ee91c6f526f7e90c22e3cff6718d",
      temoin: "melonDS.app",
      exe: "melonDS.app/Contents/MacOS/melonDS",
    },
  },
  mgba: {
    nom: "mGBA",
    version: "0.11.0",
    licence: "MPL-2.0",
    depot: "https://github.com/mgba-emu/mgba",
    pour: "gba",
    url: "https://github.com/mgba-emu/mgba/releases/download/0.11.0/mGBA-0.11.0-win64.7z",
    sha256: "a8843824ae7bb27ad91f34319e4b7eda1968d3ced6b5ab00d744c20644db033a",
    racine: "mGBA-0.11.0-win64",
    temoin: "mGBA.exe",
    exe: "mGBA.exe",
    shaders: "shaders",
    mac: {
      url: "https://github.com/mgba-emu/mgba/releases/download/0.11.0/mGBA-0.11.0-macos.dmg",
      sha256: "0b4a94c2db46e8e2471901cde1986e684f5ed5bfcc89531d6f609f749d2208b0",
      racine: "",
      temoin: "mGBA.app",
      exe: "mGBA.app/Contents/MacOS/mGBA",
      shaders: "mGBA.app/Contents/Resources/shaders",
    },
  },
  fvx: {
    nom: "UPR FVX",
    version: "1.6.3",
    licence: "GPL-3.0",
    depot: "https://github.com/upr-fvx/universal-pokemon-randomizer-fvx",
    url: "https://github.com/upr-fvx/universal-pokemon-randomizer-fvx/releases/download/vFVX1.6.3/UPR_FVX-v1_6_3-Windows.zip",
    sha256: "43bf2badbaa06b35bdab10ef438a1b2db4a78dd66d2683ec3c60e1f18edc60e9",
    racine: "",
    temoin: "UPR-FVX.jar",
    mac: {
      url: "https://github.com/upr-fvx/universal-pokemon-randomizer-fvx/releases/download/vFVX1.6.3/UPR_FVX-v1_6_3-Mac_ARM.zip",
      sha256: "621de58bc014997cf937e8e9f790f0aff72d2909f6c9c7d4c758ecf679393e98",
      // Son zip ne garde pas le droit de les lancer.
      programmes: ["java/bin/java", "java/lib/jspawnhelper"],
    },
  },
};

// Sur Mac, chaque outil prend son propre fichier. Les versions restent les mêmes.
for (const [id, { mac, ...outil }] of Object.entries(outils)) if (MAC) outils[id] = { ...outil, ...mac };
/** mGBA n'existe qu'en .7z, que l'outil de Windows 10 ne sait pas ouvrir. */
const SEPT_ZIP = {
  nom: "7-Zip",
  url: "https://github.com/ip7z/7zip/releases/download/26.07/7zr.exe",
  sha256: "62eaefc9b69b9e9946438f552ba465521988c10611ed5e703e6bbb15747f2beb",
};
const PLACE_VOULUE = 500 * 1024 * 1024;

for (const [id, outil] of Object.entries(outils)) {
  outil.dossier = () => path.join(chemins.outils, `${id}-${outil.version}`);
  outil.pret = () => fs.existsSync(path.join(outil.dossier(), outil.temoin));
}

const executer = (programme, args) =>
  new Promise((resoudre, non) =>
    execFile(programme, args, { windowsHide: true }, (e) => (e ? non(e) : resoudre())),
  );

/** macOS : « ditto » garde les liens et les signatures des .app, que tar ou une copie simple abîment. */
async function extraireMac(archive, dossier, image) {
  if (!image) return executer("/usr/bin/ditto", ["-x", "-k", archive, dossier]);
  const volume = `${dossier}.volume`;
  await executer("/usr/bin/hdiutil", [
    "attach",
    archive,
    "-nobrowse",
    "-readonly",
    "-noautoopen",
    "-mountpoint",
    volume,
  ]);
  try {
    for (const f of fs.readdirSync(volume).filter((x) => x.endsWith(".app")))
      await executer("/usr/bin/ditto", [path.join(volume, f), path.join(dossier, f)]);
  } finally {
    await executer("/usr/bin/hdiutil", ["detach", volume, "-force"]).catch(() => {});
    fs.rmSync(volume, { recursive: true, force: true });
  }
}

const extraire = (outil, archive, dossier) =>
  MAC
    ? extraireMac(archive, dossier, outil.url.endsWith(".dmg"))
    : executer(path.join(process.env.SystemRoot, "System32", "tar.exe"), ["-xf", archive, "-C", dossier]);

async function telecharger(outil, zip, avance) {
  let rep;
  try {
    rep = await fetch(outil.url);
  } catch {
    throw new Souci(t`Impossible de télécharger ${outil.nom}. Vérifie ta connexion Internet, puis réessaie.`);
  }
  if (!rep.ok)
    throw new Souci(
      t`GitHub a refusé le téléchargement de ${outil.nom} (code ${rep.status}). Réessaie dans quelques minutes.`,
    );
  const total = Number(rep.headers.get("content-length")) || 0;
  const empreinte = crypto.createHash("sha256");
  const descripteur = fs.openSync(zip, "w");
  let recu = 0;
  try {
    for await (const bloc of rep.body) {
      fs.writeSync(descripteur, bloc);
      empreinte.update(bloc);
      recu += bloc.length;
      avance(total ? recu / total : 0);
    }
  } catch {
    throw new Souci(t`Le téléchargement de ${outil.nom} s'est interrompu. Réessaie.`);
  } finally {
    fs.closeSync(descripteur);
  }
  if (empreinte.digest("hex") !== outil.sha256)
    throw new Souci(
      t`Le fichier reçu pour ${outil.nom} n'est pas celui attendu. Il a été supprimé par sécurité.`,
    );
}

const executer = (programme, args) =>
  new Promise((resoudre, non) =>
    execFile(programme, args, { windowsHide: true }, (erreur) => (erreur ? non(erreur) : resoudre())),
  );

const avecWindows = (archive, vers) =>
  executer(path.join(process.env.SystemRoot, "System32", "tar.exe"), ["-xf", archive, "-C", vers]);

async function avecSeptZip(archive, vers) {
  const programme = path.join(chemins.outils, "7zr.exe");
  try {
    await telecharger(SEPT_ZIP, programme, () => {});
    await executer(programme, ["x", archive, `-o${vers}`, "-y"]);
  } finally {
    nettoyer(programme);
  }
}

const manqueDePlace = (dossier) => {
  const disque = fs.statfsSync(dossier);
  return disque.bavail * disque.bsize < PLACE_VOULUE;
};

async function extraire(outil, archive, vers) {
  try {
    await avecWindows(archive, vers).catch((erreur) => {
      if (!outil.url.endsWith(".7z")) throw erreur;
      return avecSeptZip(archive, vers);
    });
  } catch (erreur) {
    if (erreur instanceof Souci) throw erreur;
    console.error("Extraction :", erreur.message);
    throw new Souci(
      manqueDePlace(vers)
        ? t`Impossible d'extraire ${outil.nom}. Vérifie qu'il reste de la place sur le disque.`
        : t`Impossible d'extraire ${outil.nom}. Ton antivirus l'a peut-être bloqué.`,
    );
  }
}

/** Un ancien essai a pu laisser des dossiers que Windows bloque encore : chaque essai a le sien. */
function effacerLesRestes(id) {
  for (const nom of fs.readdirSync(chemins.outils))
    if (nom.startsWith(`${id}.tmp`)) nettoyer(path.join(chemins.outils, nom));
}

/** Un fichier lu par un autre programme ne se déplace pas, mais il se copie. */
function copier(de, vers) {
  try {
    fs.cpSync(de, vers, { recursive: true });
  } catch (erreur) {
    nettoyer(vers);
    throw erreur;
  }
}

async function mettreEnPlace(outil, extrait, patience) {
  const dossier = outil.dossier();
  try {
    await insister(() => fs.rmSync(dossier, { recursive: true, force: true }), patience);
    await deplacer(extrait, dossier, patience).catch(() => copier(extrait, dossier));
  } catch (erreur) {
    console.error("Installation :", erreur.message);
  }
  if (!outil.pret())
    throw new Souci(
      t`Windows ou ton antivirus bloque l'installation de ${outil.nom}. Redémarre ton PC, puis réessaie.`,
    );
}

/** « console » : 3ds, ds ou gba. Un émulateur n'est téléchargé que si un jeu en a besoin. */
const utile = (o, console_) => !o.pour || o.pour === console_;

async function installer(avance, console_) {
  for (const [id, outil] of Object.entries(outils)) {
    if (!utile(outil, console_) || outil.pret()) continue;
    fs.mkdirSync(chemins.outils, { recursive: true });
    const zip = path.join(chemins.outils, `${id}.zip`);
    const tmp = path.join(chemins.outils, `${id}.tmp-${Date.now()}`);
    try {
      await telecharger(outil, zip, (p) => avance({ texte: t`Téléchargement de ${outil.nom}`, part: p }));
      avance({ texte: t`Installation de ${outil.nom}`, part: null });
      effacerLesRestes(id);
      fs.mkdirSync(tmp);
      try {
        await extraire(outil, zip, tmp);
        for (const f of outil.programmes ?? []) fs.chmodSync(path.join(tmp, outil.racine, f), 0o755);
      } catch (e) {
        console.error("Extraction :", e.message);
        throw new Souci(
          t`Impossible d'extraire ${outil.nom}. Vérifie qu'il reste de la place sur le disque.`,
        );
      }
      fs.rmSync(outil.dossier(), { recursive: true, force: true });
      fs.renameSync(path.join(tmp, outil.racine), outil.dossier());
      await extraire(outil, zip, tmp);
      await mettreEnPlace(outil, path.join(tmp, outil.racine));
    } finally {
      nettoyer(zip);
      nettoyer(tmp);
    }
  }
}

module.exports = {
  ouvrirArchive: avecWindows,
  outils,
  extraire,
  mettreEnPlace,
  installer,
  prets: (console_) => Object.values(outils).every((o) => !utile(o, console_) || o.pret()),
};
