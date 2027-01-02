// Pilote de mGBA, l'émulateur GBA, Game Boy Color et Game Boy. Un petit script (mgba.lua), lancé avec le jeu, répond à Cartouche :
// lire la mémoire, sauver, charger, prendre une image.
// La pause et la vitesse passent par ses raccourcis clavier. Réglages relevés dans son code (version
// 0.11.0) : src/platform/qt et src/core/config.c.
const fs = require("fs");
const net = require("net");
const path = require("path");
const crypto = require("crypto");
const { outils } = require("./outils.cjs");
const runs = require("./runs.cjs");
const { fenetre, processus, programme, volume } = require("./plateforme/index.cjs");
const cadre = require("./cadre.cjs");
const touches = require("./touches.cjs");
const memoireGba = require("./memoire-gba.cjs");
const memoireGb = require("./memoire-gb.cjs");
const { consoleDe } = require("./rom.cjs");
const { suivreNom } = require("./melon.cjs");
const { png } = require("./rendu.cjs");
const { attendre } = require("./util.cjs");
const { estGameBoy } = require("./familles.cjs");

/** Raccourcis de mGBA sur des touches que seul Cartouche peut envoyer. */
const [PAUSE, , NOM_PAUSE] = fenetre.reservee(13);
const [RAPIDE, , NOM_RAPIDE] = fenetre.reservee(14);
const [PLUS, , NOM_PLUS] = fenetre.reservee(15);
const [MOINS, , NOM_MOINS] = fenetre.reservee(16);
const [BARRE, , NOM_BARRE] = fenetre.reservee(17);

/** Les raccourcis d'origine de mGBA gêneraient les touches du jeu et ceux de Cartouche. */
const SANS_TOUCHE = [
  "loadROM",
  "loadState",
  "saveState",
  "undoLoadState",
  "undoSaveState",
  "quit",
  "reset",
  "frameAdvance",
  "holdFastForward",
  "holdRewind",
  "rewind",
  "frameRewind",
  "exitFullScreen",
  "fullscreen",
  "screenshot",
  ...Array.from({ length: 10 }, (_, i) => [`quickLoad.${i}`, `quickSave.${i}`]).flat(),
];

const BOUTONS = ["A", "B", "L", "R", "Start", "Select", "Up", "Down", "Left", "Right"];

const EFFETS = { xbrz: "xbr-lv3", mmpx: "mmpx" };

/** Une valeur que Qt sait relire : le type que mGBA donne à ses scripts automatiques. */
function scriptAuto(fichier) {
  const nombre = (x) => {
    const octets = Buffer.alloc(4);
    octets.writeUInt32BE(x);
    return octets;
  };
  const type = Buffer.from("QGBA::AutorunScriptModel::ScriptInfo\0");
  const contenu = Buffer.from(fichier);
  const morceaux = Buffer.concat([
    nombre(127),
    nombre(type.length),
    type,
    Buffer.from([0, 1]),
    nombre(contenu.length),
    contenu,
    Buffer.from([1]),
  ]);
  return `"@Variant(${[...morceaux].map((x) => "\\x" + x.toString(16)).join("")})"`;
}

const ini = (r) =>
  Object.entries(r)
    .map(
      ([nom, vitesse]) =>
        `[${nom}]\n` +
        Object.entries(vitesse)
          .map(([k, x]) => `${k}=${x}`)
          .join("\n"),
    )
    .join("\n\n") + "\n";

/**
 * mGBA ne met pas en pause hors du premier plan, n'écrit rien par-dessus l'image et ne cherche ni mise à
 * jour ni manette.
 */
function reglages({ touches: choix, filtre = "aucun" }, dossier) {
  const { clavier } = touches.completer(choix);
  const commandes = Object.fromEntries(
    touches.DS.filter((x) => BOUTONS.includes(x.nom)).map((x) => [
      `key${x.nom}`,
      fenetre.toucheQt(clavier[x.clavier]),
    ]),
  );
  const dans = (d) => path.join(dossier, d).replaceAll("\\", "/");
  return {
    "ports.qt": {
      fullscreen: programme.pleinEcranMgba,
      mute: process.env.CARTOUCHE_MUET ? 1 : 0,
      volume: process.env.CARTOUCHE_MUET ? 0 : 256,
      fastForwardRatio: 2,
      fastForwardMute: 0,
      pauseOnFocusLost: 0,
      pauseOnMinimize: 0,
      updateAutoCheck: 0,
      useDiscordPresence: 0,
      showOSD: 0,
      showFps: 0,
      showLibrary: 0,
      rewindEnable: 0,
      autoload: 0,
      autosave: 0,
      useBios: 0,
      // Or et Argent marchent sur les deux consoles : sans ça, mGBA prendrait la vieille Game Boy.
      useCgbColors: 1,
      "gb.model": "DMG",
      "sgb.model": "DMG",
      "cgb.model": "CGB",
      "cgb.hybridModel": "CGB",
      "cgb.sgbModel": "CGB",
      skipBios: 1,
      lockAspectRatio: 1,
      lockIntegerScaling: 0,
      resampleVideo: filtre === "bicubique" ? 1 : 0,
      ...(EFFETS[filtre]
        ? {
            shader: path
              .join(outils.mgba.dossier(), outils.mgba.effets, `${EFFETS[filtre]}.shader`)
              .replaceAll("\\", "/"),
          }
        : {}),
      savegamePath: dans("saves"),
      savestatePath: dans("mgba"),
      screenshotPath: dans("mgba"),
      patchPath: dans("mgba"),
      cheatsPath: dans("mgba"),
    },
    "gba.input.QT_K": commandes,
    "gb.input.QT_K": commandes,
  };
}

const raccourcis = (script) => ({
  autorunSettings: { 0: scriptAuto(script) },
  shortcutKey: {
    ...Object.fromEntries(SANS_TOUCHE.map((k) => [k, ""])),
    pause: NOM_PAUSE,
    fastForward: NOM_RAPIDE,
    fastForwardUp: NOM_PLUS,
    fastForwardDown: NOM_MOINS,
    hideMenu: NOM_BARRE,
  },
});

/** Le serveur que le script appelle, sur ce PC seulement. Le jeton écarte tout autre programme. */
class Tuyau {
  constructor(jeton) {
    this.jeton = jeton;
    this.n = 0;
    this.attentes = new Map();
    this.serveur = net.createServer((s) => this.accueillir(s));
  }
  ecouter() {
    return new Promise((resoudre, non) => {
      this.serveur.once("error", non);
      this.serveur.listen(0, "127.0.0.1", () => resoudre(this.serveur.address().port));
    });
  }
  accueillir(socket) {
    let reste = "";
    socket.setNoDelay(true);
    socket.setEncoding("latin1");
    socket.on("error", () => {});
    socket.on("data", (d) => {
      const lignes = (reste + d).split("\n");
      reste = lignes.pop();
      for (const x of lignes) {
        if (this.script !== socket) {
          if (this.script || x !== this.jeton) return socket.destroy();
          this.script = socket;
          continue;
        }
        const i = x.indexOf(" ");
        const numero = Number(x.slice(0, i));
        this.attentes.get(numero)?.(x.slice(i + 1));
        this.attentes.delete(numero);
      }
      if (this.script !== socket && reste.length > 100) socket.destroy();
    });
  }
  /** Le script répond à l'image suivante. En pause, il se tait jusqu'à la reprise. */
  demander(texte, delai = 1000) {
    if (!this.script || this.script.destroyed) return Promise.resolve(null);
    const numero = ++this.n;
    return new Promise((resoudre) => {
      const fin = setTimeout(() => {
        this.attentes.delete(numero);
        resoudre(null);
      }, delai);
      this.attentes.set(numero, (reponse) => {
        clearTimeout(fin);
        resoudre(reponse);
      });
      this.script.write(`${numero} ${texte}\n`);
    });
  }
  fermer() {
    this.script?.destroy();
    this.serveur.close();
  }
}

const auPremierPlan = (moi) => fenetre.pid() === moi.proc.pid;

/**
 * Les raccourcis se suivent un par un. mGBA ne les écoute que si sa fenêtre est devant : faux si elle ne
 * l'est pas restée.
 */
const enFile = (moi, f) =>
  (moi.file = (moi.file ?? Promise.resolve()).then(f).catch((e) => console.error("mGBA :", e.message)));

async function appuyer(moi, vk) {
  const fenetreJeu = moi.fenetres?.[0];
  if (!fenetreJeu || !auPremierPlan(moi)) return false;
  fenetre.presser(fenetreJeu, vk, true);
  await attendre(50);
  fenetre.presser(fenetreJeu, vk, false);
  await attendre(50);
  return auPremierPlan(moi);
}

const barreAffichee = (moi) => fenetre.hauteurAuDessus(moi.fenetres[0]) > 0;

/**
 * mGBA montre sa barre de menus à chaque pause, puis ne la recache que dans une fenêtre grande comme
 * l'écran. Elle arrive un peu après la touche.
 */
async function cacherBarre(moi) {
  for (let i = 0; i < 5 && !barreAffichee(moi); i++) await attendre(40);
  if (barreAffichee(moi)) await appuyer(moi, BARRE);
}

/** mGBA a un bouton « accéléré », et une touche pour chaque cran de vitesse en plus ou en moins. */
const accorder = (moi) =>
  enFile(moi, async () => {
    const reelle = (moi.reelle ??= { rapide: false, fois: 2 });
    const vitesse = moi.vitesse;
    while (vitesse > 1 && reelle.fois !== vitesse) {
      if (!(await appuyer(moi, reelle.fois < vitesse ? PLUS : MOINS))) return;
      reelle.fois += reelle.fois < vitesse ? 1 : -1;
    }
    if (reelle.rapide !== vitesse > 1 && (await appuyer(moi, RAPIDE))) reelle.rapide = vitesse > 1;
  });

const juste = (moi) =>
  (moi.reelle?.rapide ?? false) === moi.vitesse > 1 && (moi.vitesse === 1 || moi.reelle.fois === moi.vitesse);

const chemin = (moi, nom) => path.join(runs.dossierUser(moi.run.id), "mgba", nom);

const pilote = {
  nom: "mGBA",
  vitesses: [1, 2, 3, 4, 5],
  exe: outils.mgba.temoin,
  dossier: () => outils.mgba.dossier(),
  lien: "portable",
  reglages,
  scriptAuto,
  ini,
  Tuyau,
  /** Les manettes passent par Cartouche : mGBA ne doit pas les lire aussi. */
  env: {
    SDL_XINPUT_ENABLED: "0",
    SDL_DIRECTINPUT_ENABLED: "0",
    SDL_JOYSTICK_HIDAPI: "0",
    SDL_JOYSTICK_RAWINPUT: "0",
    SDL_JOYSTICK_WGI: "0",
    ...programme.envMgba,
  },
  async preparer(run, rom, choix) {
    const dossierRun = runs.dossierUser(run.id);
    suivreNom(path.join(dossierRun, "saves"), path.basename(rom, path.extname(rom)));
    fs.mkdirSync(path.join(dossierRun, "mgba"), { recursive: true });
    fs.writeFileSync(path.join(outils.mgba.dossier(), "portable.ini"), "[portable]\npath=portable\n");
    const tuyau = new Tuyau(crypto.randomBytes(16).toString("hex"));
    const port = await tuyau.ecouter();
    const script = path.join(dossierRun, "mgba", "cartouche.lua");
    fs.writeFileSync(
      script,
      fs
        .readFileSync(path.join(__dirname, "mgba.lua"), "utf8")
        .replace('"127.0.0.1", PORT', `"127.0.0.1", ${port}`)
        .replace('"JETON\\n"', `"${tuyau.jeton}\\n"`),
    );
    fs.writeFileSync(path.join(dossierRun, "config.ini"), ini(reglages(choix, dossierRun)));
    fs.writeFileSync(path.join(dossierRun, "qt.ini"), ini(raccourcis(script.replaceAll("\\", "/"))));
    const { clavier } = touches.completer(choix.touches);
    return {
      tuyau,
      carte: touches.DS.map((x) =>
        BOUTONS.includes(x.nom) ? fenetre.versSysteme(clavier[x.clavier]) : null,
      ),
      enfonces: 0,
    };
  },
  rom: (run, origine) => {
    const f = path.join(runs.dossierMod(run.id, run.titre), `jeu.${consoleDe(run.jeu)}`);
    return fs.existsSync(f) ? f : origine;
  },
  args: (rom) => [rom],
  /** Le son se règle par le système, dès que mGBA en a un. */
  async demarrer(moi, vivant) {
    while (vivant() && !volume.regler(moi.proc.pid, moi.volume / 100, moi.muet)) await attendre(30);
  },
  async fenetres(moi) {
    const fenetres = fenetre.toutes(moi.proc.pid);
    fenetres.forEach((x) => cadre.voiler(x.h));
    const jeu = fenetres.find((x) => x.titre.startsWith("mGBA"));
    return jeu && moi.tuyau.script ? (moi.fenetres = [jeu.h]) : null;
  },
  async mesures(moi) {
    if (!moi.tuyau.script) return null;
    const marche = (await moi.tuyau.demander("image", 160)) !== null;
    if (marche && moi.pret && auPremierPlan(moi)) {
      if (!juste(moi)) accorder(moi);
      if (barreAffichee(moi)) enFile(moi, () => cacherBarre(moi));
    }
    return { marche };
  },
  pause: (moi) =>
    enFile(moi, async () => {
      for (let i = 0; i < 5 && !auPremierPlan(moi); i++) {
        await cadre.viser();
        await attendre(80);
      }
      await appuyer(moi, PAUSE);
      await cacherBarre(moi);
    }),
  /**
   * L'image telle qu'elle est à l'écran. Cachée, la fenêtre ne se photographie pas : le script donne
   * alors celle de la console.
   */
  async capture(moi) {
    const image = cadre.visible() && (await processus.photographier(moi.fenetres[0]));
    if (image) {
      const pixels = Buffer.alloc(image.px.length);
      for (let i = 0; i < pixels.length; i += 4) {
        pixels[i] = image.px[i + 2];
        pixels[i + 1] = image.px[i + 1];
        pixels[i + 2] = image.px[i];
        pixels[i + 3] = 255;
      }
      return png({ l: image.l, h: image.h, px: pixels });
    }
    const photo = chemin(moi, "photo.png");
    fs.rmSync(photo, { force: true });
    if (!(await moi.tuyau.demander(`photo ${photo}`))) throw new Error("Capture impossible");
    return fs.readFileSync(photo);
  },
  async sauver(moi, n, fichier) {
    const source = chemin(moi, "etat.mga");
    fs.rmSync(source, { force: true });
    if ((await moi.tuyau.demander(`sauver ${source}`, 4000)) !== "true") return false;
    fs.mkdirSync(path.dirname(fichier), { recursive: true });
    fs.renameSync(source, fichier);
    return true;
  },
  charger: async (moi, n) =>
    (await moi.tuyau.demander(`charger ${runs.fichierEtat(moi.run, n)}`, 4000)) === "true",
  redemarrer: async (moi) => (await moi.tuyau.demander("redemarrer", 4000)) === "true",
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
  /** « masque » : un bit par bouton de touches.DS. La page lit la manette. */
  boutons(moi, masque) {
    const h = moi.fenetres?.[0];
    if (h) fenetre.tenir(h, moi, masque);
  },
  fermer: (moi) => (moi.fenetres ? fenetre.fermerFenetre(moi.fenetres[0]) : programme.arreter(moi.proc)),
  fini(run, moi) {
    moi.tuyau.fermer();
    // Le catalogue de jeux de mGBA, refait à chaque lancement : 2 Mo de trop par run.
    for (const f of ["library.sqlite3", "nointro.sqlite3"])
      fs.rm(path.join(runs.dossierUser(run.id), f), { force: true }, () => {});
  },
  async memoire(moi, famille) {
    const lire = async (a, taille) => {
      const reponse = await moi.tuyau.demander(`lire ${a} ${taille}`);
      if (reponse?.length !== taille * 2) throw new Error("Lecture impossible");
      return Buffer.from(reponse, "hex");
    };
    const ecrire = (a, octets) => moi.tuyau.demander(`ecrire ${a} ${octets.readUInt16LE()}`);
    const { creer } = estGameBoy(famille) ? memoireGb : memoireGba;
    return creer(famille, moi.run.titre, lire, ecrire);
  },
};

/** Le même émulateur sert trois consoles, qui n'ont pas la même taille d'image. */
module.exports = { ...pilote, console: "gba", pour: (console) => ({ ...pilote, console }) };
