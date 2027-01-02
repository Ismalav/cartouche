// Pilote de FullDex, qui redessine les jeux DS en grand : un seul écran large, menus compris. Comme pour
// melonDS, on écrit ses réglages avant le lancement, puis on lui envoie des touches.
// Options, réglages et pages relevés dans son code (version 1.9.3) : src/frontend/main.cpp et controls.h.
const fs = require("fs");
const path = require("path");
const { outils } = require("./outils.cjs");
const runs = require("./runs.cjs");
const { fenetre, processus, programme, volume } = require("./plateforme/index.cjs");
const cadre = require("./cadre.cjs");
const touches = require("./touches.cjs");
const memoire = require("./memoire-ds.cjs");
const melon = require("./melon.cjs");
const { versSdl } = require("./touches-sdl.cjs");
const { attendre } = require("./util.cjs");

/** Ses raccourcis sont sur F13 à F18, absentes des claviers : seul Cartouche peut les envoyer. */
const PAUSE = fenetre.F(13);
const REDEMARRER = fenetre.F(14);
const RAPIDE = fenetre.F(15);
const SAUVER = fenetre.F(16);
const CHARGER = fenetre.F(17);
const ECHANGER = fenetre.F(18);
const RACCOURCIS = {
  menu: PAUSE,
  reset: REDEMARRER,
  fast: RAPIDE,
  save: SAUVER,
  load: CHARGER,
  swap: ECHANGER,
};

const VITESSE_RAPIDE = 5;

/** Les jeux qu'il sait élargir. Diamant français et les jeux modifiés n'en font pas partie. */
const JEUX = /^(ADA[DEIS]|APA[DEFKS]|CPU[DEFIJKS]|IP[GK][DEFIJKS]|IR[ABDE][DFIJKOS])$/;
const connait = (titre) => JEUX.test(titre);

/** « sont » : le clavier du joueur, en numéros de touches de Qt. */
function reglages({ touches: choix, langue = "fr", multiExp = false }) {
  const { clavier } = touches.completer(choix);
  const boutons = touches.DS.map((x) => [x.nom.toLowerCase(), fenetre.versSysteme(clavier[x.clavier])]);
  return {
    view: "merged",
    fullscreen: 0,
    wide: 1,
    window: "1280x720",
    ultrawide_notice: 1,
    fast_button: "toggle",
    fast_speed: VITESSE_RAPIDE,
    auto_state: 0,
    auto_resume: 0,
    rewind_mb: 0,
    start_button: "ds",
    nav_style: "off",
    companion_overlay: 0,
    language: langue,
    list_lang: langue,
    ra: 0,
    exp_all: Number(multiExp),
    ...Object.fromEntries(
      [...boutons, ...Object.entries(RACCOURCIS)].map(([nom, vk]) => [`map_key_${nom}`, versSdl(vk)]),
    ),
  };
}

const ini = (r) =>
  Object.entries(r)
    .map(([cle, valeur]) => `${cle}=${valeur}\n`)
    .join("");

const enFile = (moi, f) => (moi.file = (moi.file ?? Promise.resolve()).then(f).catch(() => {}));

async function appuyer(moi, vk) {
  const jeu = moi.fenetres?.[0];
  if (!jeu) return;
  fenetre.presser(jeu, vk, true);
  await attendre(90);
  fenetre.presser(jeu, vk, false);
  await attendre(50);
}

const dossierEtats = (run) => path.join(runs.dossierUser(run.id), "fulldex");

/** Le code Windows de chaque bouton de la console. */
const carteDe = (choix) => {
  const { clavier } = touches.completer(choix.touches);
  return touches.DS.map((x) => fenetre.versSysteme(clavier[x.clavier]));
};

const charge = (moi) => enFile(moi, () => appuyer(moi, CHARGER));

const lecteurDe = (moi) => (moi.lecteur ??= memoire.ouvrir(moi.proc.pid, moi.run.titre));

/** La console compte ses images à cet endroit : le nombre ne bouge plus en pause. */
const COMPTEUR_IMAGES = 0x027ffc3c;
const imagesVues = (moi) => lecteurDe(moi)?.lire(COMPTEUR_IMAGES, 4).readUInt32LE(0) ?? 0;

module.exports = {
  nom: "FullDex",
  moteur: "fulldex",
  vitesses: [1, VITESSE_RAPIDE],
  exe: "Pokemon Fulldex.exe",
  dossier: () => outils.fulldex.dossier(),
  lien: "partie",
  console: "ds",
  cadre: "entier",
  env: {
    SSR_NO_PAD: "1",
    ...(process.env.CARTOUCHE_MUET && { SDL_AUDIODRIVER: "dummy" }),
  },
  connait,
  reglages,
  ini,
  carteDe,
  charge,
  VITESSE_RAPIDE,
  preparer(run, rom, choix) {
    const dossierRun = runs.dossierUser(run.id);
    const base = path.basename(rom, path.extname(rom));
    melon.suivreNom(path.join(dossierRun, "saves"), base);
    fs.mkdirSync(dossierEtats(run), { recursive: true });
    const config = path.join(dossierRun, "fulldex.ini");
    fs.writeFileSync(config, ini(reglages(choix)));
    return {
      transit: path.join(dossierEtats(run), `${base}.sav.state`),
      carte: carteDe(choix),
      enfonces: 0,
      // L'état voulu est chargé au démarrage.
      etatCharge: choix.etat !== null && choix.etat !== undefined,
    };
  },
  rom: (run, origine) => melon.rom(run, origine),
  args(rom, _integre, { run, etat }) {
    const dossierRun = runs.dossierUser(run.id);
    const base = path.basename(rom, path.extname(rom));
    const noms = path.join("data", "funcs", `${run.titre}.txt`);
    return [
      rom,
      ...["--save", path.join(dossierRun, "saves", `${base}.sav`)],
      ...["--config", path.join(dossierRun, "fulldex.ini")],
      ...["--cloud-dir", dossierEtats(run)],
      ...["--states", dossierEtats(run)],
      ...["--cheats", dossierEtats(run)],
      // Sans ce mot, un jeu randomisé serait refusé.
      ...(run.mod === "origine" ? [] : ["--rom-hack"]),
      "--jit",
      ...(fs.existsSync(path.join(outils.fulldex.dossier(), noms)) ? ["--funcs", noms] : []),
      ...(etat === null || etat === undefined ? [] : ["--state-load", runs.fichierEtat(run, etat)]),
    ];
  },
  async demarrer(moi, vivant) {
    if (process.env.CARTOUCHE_MUET) return;
    while (vivant() && !volume.regler(moi.proc.pid, moi.volume / 100, moi.muet)) await attendre(30);
  },
  async fenetres(moi) {
    const jeu = fenetre.principale(moi.proc.pid);
    if (!jeu) return null;
    cadre.voiler(jeu);
    moi.fenetres = [jeu];
    return moi.fenetres;
  },
  async mesures(moi) {
    if (!moi.fenetres) return null;
    const avant = imagesVues(moi);
    await attendre(60);
    return { marche: imagesVues(moi) !== avant };
  },
  pause: (moi) => enFile(moi, () => appuyer(moi, PAUSE)),
  async capture(moi) {
    if (cadre.actif() && !cadre.visible()) return moi.image ?? null;
    const image = await processus.photographier(moi.fenetres[0]);
    if (!image) throw new Error("Capture impossible");
    return melon.composer([image]);
  },
  async sauver(moi, _n, fichier) {
    const source = moi.transit;
    fs.rmSync(source, { force: true });
    await enFile(moi, () => appuyer(moi, SAUVER));
    if (!(await melon.attendreFichier(source, moi.etatMini))) return false;
    fs.mkdirSync(path.dirname(fichier), { recursive: true });
    fs.copyFileSync(source, fichier);
    return true;
  },
  /** Il demande « Charger ? », le choix posé sur « Annuler » : on monte, puis on valide. */
  async charger(moi, n) {
    if (moi.etatCharge) return !(moi.etatCharge = false);
    fs.copyFileSync(runs.fichierEtat(moi.run, n), moi.transit);
    await charge(moi);
    await enFile(moi, async () => {
      await attendre(400);
      await appuyer(moi, moi.carte[touches.DS.findIndex(({ nom }) => nom === "Up")]);
      await appuyer(moi, moi.carte[touches.DS.findIndex(({ nom }) => nom === "A")]);
      await attendre(400);
    });
    return true;
  },
  async redemarrer(moi) {
    await enFile(moi, () => appuyer(moi, REDEMARRER));
    return true;
  },
  son: (moi, actif) => void volume.regler(moi.proc.pid, moi.volume / 100, !actif),
  volume: (moi) => void volume.regler(moi.proc.pid, moi.volume / 100, moi.muet),
  vitesse(moi) {
    if ((moi.reelle ?? 1) === moi.vitesse) return;
    moi.reelle = moi.vitesse;
    enFile(moi, () => appuyer(moi, RAPIDE));
  },
  disposition() {},
  /** Montre en grand l'autre écran de la console. */
  inverser: (moi) => void enFile(moi, () => appuyer(moi, ECHANGER)),
  boutons(moi, masque) {
    const jeu = moi.fenetres?.[0];
    if (jeu) fenetre.tenir(jeu, moi, masque);
  },
  fermer: (moi) => (moi.fenetres ? fenetre.fermerFenetre(moi.fenetres[0]) : programme.arreter(moi.proc)),
  fini(_run, moi) {
    moi.lecteur?.fermer();
  },
  async memoire(moi, famille) {
    const lecteur = lecteurDe(moi);
    return lecteur && memoire.creer(famille, lecteur.lire, lecteur.ecrire);
  },
};
