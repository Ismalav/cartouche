// Pilote d'Azahar, l'émulateur 3DS : par son interface de pilotage (rpc.cjs) et par des touches absentes
// des claviers.
const fs = require("fs");
const path = require("path");
const chemins = require("./chemins.cjs");
const { outils } = require("./outils.cjs");
const rpc = require("./rpc.cjs");
const runs = require("./runs.cjs");
const qt = require("./qtconfig.cjs");
const { fenetre, programme } = require("./plateforme/index.cjs");
const consoles = require("./console.cjs");
const memoire = require("./memoire.cjs");
const objets = require("./objets.cjs");
const badges = require("./badges.cjs");
const touches = require("./touches.cjs");
const { attendre } = require("./util.cjs");
const modele = () => path.join(chemins.commun, "qt-config.ini");
const confRun = (id) => path.join(runs.dossierUser(id), "config", "qt-config.ini");
const touche = (moi, vk, fois) => fenetre.touche(moi.proc.pid, vk, fois);

/** Attend que le fichier d'état soit entièrement écrit : taille stable. */
async function attendreFichier(fichier) {
  let taille = -1;
  for (let i = 0; i < 100; i++) {
    await attendre(200);
    try {
      const infos = fs.statSync(fichier);
      if (infos.size > 256 && infos.size === taille) return true;
      taille = infos.size;
    } catch {}
  }
  return false;
}

/**
 * Azahar n'écoute ses raccourcis qu'au premier plan : sinon la vitesse attend, et « mesures » réessaie.
 * x1 = vitesse normale. Au-delà, son Turbo, parti de 200 % et réglé par crans de 5 %.
 */
function accorder(moi) {
  const { vitesse, reelle = 1 } = moi;
  if (vitesse === reelle || fenetre.pid() !== moi.proc.pid) return;
  moi.reelle = vitesse;
  if (vitesse === 1) return touche(moi, fenetre.F(20));
  touche(moi, fenetre.F(19));
  const crans = (vitesse * 100 - moi.turbo) / 5;
  if (crans) touche(moi, crans > 0 ? fenetre.F(21) : fenetre.F(22), Math.abs(crans));
  moi.turbo = vitesse * 100;
}

/** Tenus ensemble, ces boutons ramènent les jeux Pokémon à leur écran titre. */
const RETOUR_AU_TITRE = ["button_l", "button_r", "button_start"];

/**
 * Azahar pose un témoin pendant qu'il charge les shaders gardés d'un jeu, et l'efface après. S'il est
 * resté, le chargement a été coupé : Azahar bloquerait le jeu sur un message. On efface alors les
 * shaders de ce jeu, il les refait en jouant.
 */
function reparerShaders(dossier, titre) {
  const vulkan = path.join(dossier, "vulkan");
  const pipeline = path.join(vulkan, "pipeline");
  const debut = titre.toLowerCase();
  const temoin = path.join(pipeline, `${titre}-loading.flag`);
  if (!fs.existsSync(temoin)) return false;
  for (const cache of [path.join(vulkan, "transferable"), pipeline])
    for (const f of fs.existsSync(cache) ? fs.readdirSync(cache) : [])
      if (f.toLowerCase().startsWith(debut)) fs.rmSync(path.join(cache, f), { force: true });
  return true;
}

module.exports = {
  reparerShaders,
  nom: "Azahar",
  console: "3ds",
  vitesses: [1, 2, 3, 4, 5],
  exe: outils.azahar.temoin,
  dossier: () => outils.azahar.dossier(),
  lien: "user",
  journal: (run) => path.join(runs.dossierUser(run.id), "log", "azahar_log.txt"),
  attendreFichier,
  preparer(run, rom, { son = true, volume = 45, ...choix }) {
    const cible = runs.dossierUser(run.id);
    // Les shaders compilés ne dépendent pas de la run : les partager évite des saccades à chaque
    // nouvelle run.
    const shaders = path.join(cible, "shaders");
    const communs = path.join(chemins.commun, "shaders");
    fs.mkdirSync(communs, { recursive: true });
    if (!fs.existsSync(shaders)) fs.symlinkSync(communs, shaders, "junction");
    reparerShaders(communs, run.titre);
    consoles.reglerLangue(cible, choix.langue);
    qt.preparer(confRun(run.id), modele(), { son, volume, ...choix });
    // Avant la 1.7.0, une option ajoutait ici un code de Super Bonbons.
    fs.rmSync(path.join(cible, "cheats", `${run.titre}.txt`), { force: true });
    // Lancé pour la manette, Azahar la lit seul, avec toute la finesse du stick. Lancé pour le clavier,
    // il l'ignore : la page la lui transmet.
    const relais = choix.commandes !== "manette";
    const { clavier } = touches.completer(choix.touches);
    return {
      turbo: 200,
      rendu: choix.carte?.rendu,
      volumeNul: !son,
      relais,
      carte: touches.TOUTES_3DS.map((id) => fenetre.versSysteme(clavier[id])),
      enfonces: 0,
    };
  },
  rom: (run, origine) => origine,
  args: (rom, hote) => [
    ...(programme.pleinEcranAzahar && (hote || !process.env.CARTOUCHE_FENETRE) ? ["-f"] : []),
    rom,
  ],
  demarrer() {},
  fenetres: async (moi) => {
    const h = fenetre.principale(moi.proc.pid);
    return h && [h];
  },
  async mesures(moi) {
    const m = await rpc.mesures();
    if (m?.fpsSysteme > 0 && moi.pret) accorder(moi);
    return m && { ...m, marche: m.fpsSysteme > 0 };
  },
  pause: (moi) => touche(moi, fenetre.F(4)),
  capture: (moi, grand) => rpc.capture(grand ? 0 : 1),
  sauver: async (moi, n, f) => (await rpc.sauverEtat(n)) && (await attendreFichier(f)),
  charger: (moi, n) => rpc.chargerEtat(n),
  /** Faux si Azahar lit lui-même la manette : Cartouche ne peut alors pas appuyer à la place du joueur. */
  async redemarrer(moi) {
    if (!moi.relais) return false;
    const masque = RETOUR_AU_TITRE.reduce((m, nom) => m | (1 << touches.TOUTES_3DS.indexOf(nom)), 0);
    module.exports.boutons(moi, masque);
    await attendre(400);
    module.exports.boutons(moi, 0);
    return true;
  },
  /** Lancé muet, Azahar est à volume zéro : il faut alors remonter le volume. */
  son(moi, actif) {
    if (actif && moi.volumeNul) {
      touche(moi, fenetre.F(18), qt.appuisPour(moi.volume));
      moi.volumeNul = false;
      return;
    }
    touche(moi, fenetre.F(17));
    if (actif && moi.volumeEnAttente) {
      moi.volumeEnAttente = false;
      touche(moi, fenetre.F(24), 40);
      touche(moi, fenetre.F(18), qt.appuisPour(moi.volume));
    }
  },
  /**
   * Azahar ne sait que monter ou baisser d'un cran : on redescend à zéro, puis on remonte au volume
   * voulu.
   */
  volume(moi) {
    if (moi.volumeNul) return; // il sera réglé quand le son reviendra
    if (moi.muet) {
      moi.volumeEnAttente = true;
      return;
    }
    touche(moi, fenetre.F(24), 40);
    touche(moi, fenetre.F(18), qt.appuisPour(moi.volume));
  },
  vitesse(moi) {
    accorder(moi);
  },
  disposition: (moi) => touche(moi, fenetre.F(23)),
  inverser: (moi) => touche(moi, fenetre.F(7)),
  boutons(moi, masque) {
    const h = moi.relais && fenetre.principale(moi.proc.pid);
    if (h) fenetre.tenir(h, moi, masque);
  },
  fermer: (moi) => fenetre.fermer(moi.proc.pid),
  fini(run) {
    try {
      fs.copyFileSync(confRun(run.id), modele());
    } catch {}
  },
  /** De quoi lire l'équipe, le combat et le sac, ou null si le jeu n'est pas encore là. */
  async memoire(moi, famille) {
    if (!(await rpc.choisirProcessus(moi.run.titre))) return null;
    let enCours = null;
    return {
      equipe: () => memoire.equipe(famille),
      mettreKo: memoire.mettreKo,
      combat: async (equipe) => (enCours = await memoire.combat(famille, equipe)),
      lieu: () => memoire.lieu(famille),
      sauvage: () => !!enCours?.sauvage,
      sac: () => objets.sac(famille),
      sauvegarde: async () =>
        (await memoire.equipe(famille)).length ? { lire: rpc.lireMemoire, ecrire: rpc.ecrireMemoire } : null,
      badges: () => badges.lire3ds(famille),
    };
  },
};
