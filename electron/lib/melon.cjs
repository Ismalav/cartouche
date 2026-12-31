// Pilote de melonDS, l'émulateur DS. Il n'a pas d'interface de pilotage : on écrit ses réglages avant le
// lancement, puis on lui envoie des touches.
// Réglages et raccourcis relevés dans son code (version 1.1) : src/frontend/qt_sdl, Config.cpp,
// EmuInstanceInput.cpp, EmuThread.cpp et Window.cpp.
const fs = require("fs");
const path = require("path");
const { outils } = require("./outils.cjs");
const runs = require("./runs.cjs");
const fenetre = require("./premier-plan.cjs");
const cadre = require("./cadre.cjs");
const processus = require("./processus.cjs");
const volume = require("./volume.cjs");
const touches = require("./touches.cjs");
const memoire = require("./memoire-ds.cjs");
const { png } = require("./rendu.cjs");
const { attendre } = require("./util.cjs");
const { MAC } = require("./plateforme.cjs");

/**
 * Raccourcis de melonDS sur F13 à F24, absentes des claviers : seul Cartouche peut les envoyer. [code
 * Windows, code Qt]
 */
const F = (n) => [0x7c + n - 13, 16777276 + n - 13];
const PAUSE = F(13);
const REDEMARRER = F(14);
const RAPIDE = F(19);
const MAX = F(20);
const PLEIN = F(24);
const F8 = 0x77;
const PLACE = 8;

const LANGUES = { fr: 2, en: 1 };

/**
 * melonDS n'ouvre pas de micro, ne met pas en pause hors du premier plan et n'écrit rien par-dessus
 * l'image.
 */
function reglages(
  { touches: choix, nettete = 4, filtre = "aucun", langue = "fr", son = true, volume: force = "moyen" },
  dossier,
) {
  const t = touches.completer(choix);
  const clavier = Object.fromEntries(touches.DS.map((x) => [x.nom, t.clavier[x.clavier]]));
  const chemin = (d) => path.join(dossier, d).replaceAll("\\", "/");
  const fenetreDs = (numero) => ({
    [`Instance0.Window${numero}`]: {
      Enabled: true,
      ScreenLayout: 2,
      ScreenSizing: numero ? 5 : 4,
      ScreenRotation: 0,
      ScreenGap: 0,
      ScreenSwap: false,
      IntegerScaling: false,
      ScreenFilter: filtre === "xbrz" || filtre === "bicubique",
      ShowOSD: false,
      ScreenAspectTop: 0,
      ScreenAspectBot: 0,
      Geometry: "",
    },
  });
  return {
    "": {
      LimitFPS: true,
      AudioSync: false,
      TargetFPS: 60.0,
      FastForwardFPS: 180.0,
      SlowmoFPS: 300.0,
      PauseLostFocus: false,
    },
    Emu: { ConsoleType: 0, DirectBoot: true, ExternalBIOSEnable: false },
    Mic: { InputType: 0 },
    Mouse: { Hide: true, HideSeconds: 3 },
    Audio: { BitDepth: 0, Interpolation: 0 },
    JIT: { Enable: true },
    Screen: { UseGL: true, VSync: false },
    "3D": { Renderer: 1 },
    "3D.GL": { ScaleFactor: nettete, BetterPolygons: nettete > 1, HiresCoordinates: true },
    Instance0: {
      SaveFilePath: chemin("saves"),
      SavestatePath: chemin("melon"),
      CheatFilePath: chemin("melon"),
      EnableCheats: false,
      JoystickID: 0,
    },
    "Instance0.Audio": { Volume: qt.volumeDepart(son, force) },
    "Instance0.Firmware": { OverrideSettings: true, Username: "Joueur", Language: LANGUES[langue] ?? 1 },
    "Instance0.Keyboard": {
      ...clavier,
      HK_Pause: PAUSE[1],
      HK_Reset: REDEMARRER[1],
      HK_FastForwardToggle: RAPIDE[1],
      HK_SlowMoToggle: MAX[1],
      HK_FullscreenToggle: PLEIN[1],
    },
    ...fenetreDs(0),
    ...fenetreDs(1),
  };
}

const DECIMAUX = new Set(["TargetFPS", "FastForwardFPS", "SlowmoFPS"]);

const toml = (r) =>
  Object.entries(r)
    .map(
      ([nom, valeur]) =>
        (nom ? `[${nom}]\n` : "") +
        Object.entries(valeur)
          .map(([k, x]) => `${k} = ${DECIMAUX.has(k) ? x.toFixed(1) : JSON.stringify(x)}`)
          .join("\n"),
    )
    .join("\n\n") + "\n";

/** melonDS nomme ses fichiers d'après la ROM. Si elle a changé de nom, la sauvegarde du jeu la suit. */
function suivreNom(dossier, base) {
  fs.mkdirSync(dossier, { recursive: true });
  const sauvegarde = path.join(dossier, base + ".sav");
  const l = fs.readdirSync(dossier).filter((x) => x.endsWith(".sav"));
  if (!fs.existsSync(sauvegarde) && l.length === 1) fs.renameSync(path.join(dossier, l[0]), sauvegarde);
}

const appuyer = async (moi, [vk], duree = 110) => {
  const fenetreJeu = moi.fenetres?.[0];
  if (!fenetreJeu) return;
  fenetre.presser(fenetreJeu, vk, true);
  await attendre(duree);
  fenetre.presser(fenetreJeu, vk, false);
  await attendre(40);
};

/** Les raccourcis se suivent un par un : melonDS ne voit pas deux appuis dans la même image. */
const enFile = (moi, f) => (moi.file = (moi.file ?? Promise.resolve()).then(f).catch(() => {}));

/**
 * melonDS n'a que deux vitesses en plus de la normale, une par bascule : x3 et x5. La seconde l'emporte
 * quand les deux sont mises.
 */
const accorder = (moi) =>
  enFile(moi, async () => {
    const actuelle = moi.reelle ?? 1;
    const voulue = moi.vitesse;
    if (actuelle === voulue || !/\[\d+\//.test(fenetre.titre(moi.fenetres[0]))) return;
    moi.reelle = voulue;
    if (actuelle !== 1) await appuyer(moi, actuelle === 3 ? RAPIDE : MAX);
    if (voulue !== 1) await appuyer(moi, voulue === 3 ? RAPIDE : MAX);
  });

const transit = (moi) => path.join(runs.dossierUser(moi.run.id), "melon", `${moi.base}.ml${PLACE}`);

/** Colle l'image de chaque écran à sa place, sans la fiche. */
function composer(images) {
  const [a, b] = images;
  const ecrans = b ? (a.l >= b.l ? [a, b] : [b, a]) : [a];
  const [grand, p] = ecrans;
  const largeur = grand.l + (p ? p.l : 0);
  const pixels = Buffer.alloc(largeur * grand.h * 4);
  for (let i = 3; i < pixels.length; i += 4) pixels[i] = 255;
  ecrans.forEach((image, rang) => {
    const x = rang ? grand.l : 0;
    const y = rang ? grand.h - image.h : 0;
    for (let j = Math.max(0, -y); j < image.h; j++)
      for (let i = 0; i < image.l; i++) {
        const source = (j * image.l + i) * 4;
        const cible = ((j + y) * largeur + x + i) * 4;
        pixels[cible] = image.px[source + 2];
        pixels[cible + 1] = image.px[source + 1];
        pixels[cible + 2] = image.px[source];
      }
  });
  return png({ l: largeur, h: grand.h, px: pixels });
}

const visible = (x) => !!x;

/**
 * melonDS ne retrouve pas un fichier dont le nom a un accent. On lui en donne un simple, dans la run :
 * un lien vers la ROM, ou une copie si elle est sur un autre disque.
 */
function nomSimple(rom, dossier) {
  if (/^[\x20-\x7e]+$/.test(path.basename(rom))) return rom;
  const copie = path.join(dossier, "rom", "jeu.nds");
  const infos = fs.statSync(rom);
  const la = fs.statSync(copie, { throwIfNoEntry: false });
  if (la && la.size === infos.size && Math.abs(la.mtimeMs - infos.mtimeMs) < 2000) return copie;
  fs.mkdirSync(path.dirname(copie), { recursive: true });
  fs.rmSync(copie, { force: true });
  try {
    fs.linkSync(rom, copie);
  } catch {
    fs.copyFileSync(rom, copie);
  }
  return copie;
}

module.exports = {
  nom: "melonDS",
  vitesses: [1, 3, 5],
  exe: outils.melonds.exe,
  dossier: () => outils.melonds.dossier(),
  lien: "portable",
  reglages,
  nomSimple,
  suivreNom,
  toml,
  console: "ds",
  preparer(run, rom, choix) {
    const dossierRun = runs.dossierUser(run.id);
    const base = path.basename(rom, path.extname(rom));
    suivreNom(path.join(dossierRun, "saves"), base);
    fs.mkdirSync(path.join(dossierRun, "melon"), { recursive: true });
    fs.writeFileSync(path.join(dossierRun, "melonDS.toml"), toml(reglages(choix, dossierRun)));
    // melonDS n'autorise le chargement que si un état existe déjà au démarrage.
    const etat = path.join(dossierRun, "melon", `${base}.ml${PLACE}`);
    if (choix.etat !== null && choix.etat !== undefined)
      fs.copyFileSync(runs.fichierEtat(run, choix.etat), etat);
    else if (!fs.existsSync(etat)) fs.writeFileSync(etat, "");
    const t = touches.completer(choix.touches);
    return { base, carte: touches.DS.map((x) => fenetre.versWindows(t.clavier[x.clavier])), enfonces: 0 };
  },
  /** melonDS lit une ROM entière : celle de la run si elle est randomisée, sinon celle du joueur. */
  rom: (run, origine) => {
    const f = path.join(runs.dossierMod(run.id, run.titre), "jeu.nds");
    return fs.existsSync(f) ? f : nomSimple(origine, runs.dossierUser(run.id));
  },
  // Lancé depuis le dossier de la ROM, melonDS n'a besoin que de son nom : un accent dans le chemin ne
  // gêne plus.
  args: (rom) => [`.${path.sep}${path.basename(rom)}`],
  depuis: (rom) => path.dirname(rom),
  /** Le son se règle dans le mélangeur de Windows, dès que melonDS y apparaît. */
  async demarrer(moi, vivant) {
    while (vivant() && !volume.regler(moi.proc.pid, moi.volume / 100, moi.muet)) await attendre(30);
  },
  /**
   * Deux fenêtres, une par écran. Leur barre de menus ne disparaît qu'en plein écran : on le demande
   * avant de les poser.
   */
  async fenetres(moi, vivant) {
    const fenetres = fenetre.toutes(moi.proc.pid);
    const par = (n) => fenetres.find((x) => x.titre.startsWith(`[w${n}]`))?.h;
    const deux = [par(1), par(2)];
    if (!deux.every(visible)) {
      fenetres.forEach((x) => cadre.voiler(x.h));
      return null;
    }
    deux.forEach(cadre.voiler);
    moi.fenetres = deux;
    for (let i = 0; i < 40 && vivant(); i++) {
      if (!deux.some(fenetre.aBordure)) return deux;
      if (i % 10 === 0) await appuyer(moi, PLEIN);
      await attendre(50);
    }
    return deux;
  },
  /** Le titre de la fenêtre donne la vitesse tant que le jeu tourne. */
  async mesures(moi) {
    const fenetreJeu = moi.fenetres?.[0];
    if (!fenetreJeu) return null;
    const marche = /\[\d+\/\d+\]/.test(fenetre.titre(fenetreJeu));
    // En pause, melonDS ne lit pas les touches de vitesse : elles partent à la reprise.
    if (marche && moi.pret && (moi.reelle ?? 1) !== moi.vitesse) accorder(moi);
    return { marche };
  },
  pause: (moi) => enFile(moi, () => appuyer(moi, PAUSE)),
  async capture(moi) {
    if (cadre.actif() && !cadre.visible()) return moi.image ?? null; // une fenêtre cachée ne se photographie pas
    const images = (
      await Promise.all(moi.fenetres.filter((h) => cadre.zone(h)).map(processus.photographier))
    ).filter(visible);
    if (!images.length) throw new Error("Capture impossible");
    return composer(images);
  },
  async sauver(moi, n, fichier) {
    const source = transit(moi);
    fs.rmSync(source, { force: true });
    let parti = false;
    for (let i = 0; i < 10 && !parti; i++) {
      await cadre.viser();
      await attendre(80);
      parti = fenetre.avecMaj(moi.proc.pid, F8);
    }
    if (!parti || !(await module.exports.attendreFichier(source))) return false;
    fs.mkdirSync(path.dirname(fichier), { recursive: true });
    fs.copyFileSync(source, fichier);
    return true;
  },
  async attendreFichier(fichier) {
    let taille = -1;
    for (let i = 0; i < 60; i++) {
      await attendre(100);
      try {
        const t = fs.statSync(fichier).size;
        if (t > 1 << 20 && t === taille) return true;
        taille = t;
      } catch {}
    }
    return false;
  },
  async charger(moi, n) {
    fs.copyFileSync(runs.fichierEtat(moi.run, n), transit(moi));
    await cadre.viser();
    await attendre(60);
    await enFile(moi, () => appuyer(moi, [F8]));
    return true;
  },
  sonAuLancement: MAC && { son: true, volume: true },
  async redemarrer(moi) {
    await cadre.viser();
    await attendre(60);
    await enFile(moi, () => appuyer(moi, REDEMARRER));
    return true;
  },
  son: (moi, actif) => {
    volume.regler(moi.proc.pid, moi.volume / 100, !actif);
  },
  volume: (moi) => {
    volume.regler(moi.proc.pid, moi.volume / 100, moi.muet);
  },
  vitesse: (moi) => {
    accorder(moi);
  },
  disposition() {},
  inverser() {},
  /**
   * « masque » : un bit par bouton de touches.DS. La page lit la manette, car melonDS numérote autrement
   * les boutons de chaque modèle.
   */
  boutons(moi, masque) {
    const h = moi.fenetres?.[0];
    if (h) fenetre.tenir(h, moi, masque);
  },
  fermer: (moi) => (moi.fenetres ? fenetre.fermerFenetre(moi.fenetres[0]) : moi.proc.kill()),
  fini(run, moi) {
    moi.lecteur?.fermer();
  },
  /** macOS ne laisse pas lire la mémoire de melonDS. */
  sansFiche: MAC,
  async memoire(moi, famille) {
    if (MAC) return null;
    moi.lecteur ??= memoire.ouvrir(moi.proc.pid, moi.run.titre);
    return moi.lecteur && memoire.creer(famille, moi.lecteur.lire);
  },
};
