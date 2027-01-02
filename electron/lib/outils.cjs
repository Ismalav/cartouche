// Téléchargement des outils depuis leurs dépôts officiels, versions et empreintes figées.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFile } = require("child_process");
const chemins = require("./chemins.cjs");
const { paquets, systeme } = require("./plateforme/index.cjs");
const { Souci, deplacer, insister, nettoyer } = require("./util.cjs");
const { t } = require("./langue.cjs");

const outils = {
  azahar: {
    nom: "Azahar",
    version: "2127.1.1",
    licence: "GPL-3.0",
    depot: "https://github.com/azahar-emu/azahar",
    pour: ["3ds"],
    ...paquets.azahar,
  },
  melonds: {
    nom: "melonDS",
    version: "1.1",
    licence: "GPL-3.0",
    depot: "https://github.com/melonDS-emu/melonDS",
    pour: ["ds"],
    ...paquets.melonds,
  },
  /** Facultatif : téléchargé seulement si le joueur choisit l'affichage large. */
  fulldex: {
    nom: "FullDex",
    version: "1.9.3",
    licence: "GPL-3.0",
    depot: "https://github.com/mamesj/fulldex",
    pour: ["fulldex"],
    ...paquets.fulldex,
  },
  mgba: {
    nom: "mGBA",
    version: "0.11.0",
    licence: "MPL-2.0",
    depot: "https://github.com/mgba-emu/mgba",
    pour: ["gba", "gbc", "gb"],
    ...paquets.mgba,
  },
  fvx: {
    nom: "UPR FVX",
    version: "1.6.3",
    licence: "GPL-3.0",
    depot: "https://github.com/upr-fvx/universal-pokemon-randomizer-fvx",
    ...paquets.fvx,
  },
};

/** mGBA n'existe qu'en .7z, que l'outil de Windows 10 ne sait pas ouvrir. */
const SEPT_ZIP = {
  nom: "7-Zip",
  url: "https://github.com/ip7z/7zip/releases/download/26.07/7zr.exe",
  sha256: "62eaefc9b69b9e9946438f552ba465521988c10611ed5e703e6bbb15747f2beb",
};
const PLACE_VOULUE = 500 * 1024 * 1024;

for (const [id, outil] of Object.entries(outils)) {
  outil.dossier = () => path.join(chemins.outils, `${id}-${outil.version}`);
  outil.pret = () => !!outil.temoin && fs.existsSync(path.join(outil.dossier(), outil.temoin));
}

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
    await systeme.extraire(archive, vers).catch((erreur) => {
      if (!outil.url.endsWith(".7z")) throw erreur;
      return avecSeptZip(archive, vers);
    });
    await outil.preparer?.(vers);
    for (const nom of outil.programmes ?? []) fs.chmodSync(path.join(vers, outil.racine, nom), 0o755);
  } catch (erreur) {
    if (erreur instanceof Souci) throw erreur;
    console.error("Extraction :", erreur.message);
    throw new Souci(
      !systeme.antivirus || manqueDePlace(vers)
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
      systeme.antivirus
        ? t`Windows ou ton antivirus bloque l'installation de ${outil.nom}. Redémarre ton PC, puis réessaie.`
        : t`Impossible d'extraire ${outil.nom}. Vérifie qu'il reste de la place sur le disque.`,
    );
}

/** « console » : 3ds, ds, gba, gbc, gb, ou fulldex pour la DS en large. Un émulateur n'est téléchargé que si un jeu en a besoin. */
const utile = (o, console_) => !o.pour || o.pour.includes(console_);
const emulateurDe = (console_) => Object.keys(outils).find((id) => outils[id].pour?.includes(console_));

async function installer(avance, console_) {
  for (const [id, outil] of Object.entries(outils)) {
    if (!utile(outil, console_) || outil.pret()) continue;
    if (!outil.url) throw new Souci(t`${outil.nom} n'est pas encore disponible pour Mac.`);
    fs.mkdirSync(chemins.outils, { recursive: true });
    const zip = path.join(chemins.outils, `${id}.zip`);
    const tmp = path.join(chemins.outils, `${id}.tmp-${Date.now()}`);
    try {
      await telecharger(outil, zip, (p) => avance({ texte: t`Téléchargement de ${outil.nom}`, part: p }));
      avance({ texte: t`Installation de ${outil.nom}`, part: null });
      effacerLesRestes(id);
      fs.mkdirSync(tmp);
      await extraire(outil, zip, tmp);
      await mettreEnPlace(outil, path.join(tmp, outil.racine));
    } finally {
      nettoyer(zip);
      nettoyer(tmp);
    }
  }
}

module.exports = {
  ouvrirArchive: systeme.ouvrirArchive,
  outils,
  extraire,
  mettreEnPlace,
  installer,
  emulateurDe,
  prets: (console_) => Object.values(outils).every((o) => !utile(o, console_) || o.pret()),
};
