// Les jeux GBA dans FullDex. Son lecteur GBA ne prend pas d'options au lancement : il lit tout dans son
// propre dossier. Le lien « partie » l'y fait tomber sur les fichiers de la run.
// Réglages et rangement relevés dans son code (version 1.9.3) : src/gba/frontend/main.cpp et games.h.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const runs = require("./runs.cjs");
const { processus } = require("./plateforme/index.cjs");
const mgba = require("./mgba.cjs");
const fulldex = require("./fulldex.cjs");
const memoire = require("./memoire-gba.cjs");
const { suivreNom } = require("./melon.cjs");
const { attendre } = require("./util.cjs");
/** Les cartouches qu'il connaît, et le nom qu'il donne à leur sauvegarde. */
const CARTOUCHES = require("./fulldex-gba.json");

/** Rouge Feu et Vert Feuille japonais n'ont pas de version large. */
const JEUX = /^(AX[VP][DEFIJS]|BPE[DEFIJS]|BP[RG][DEFIS])$/;

const JEU = "jeu";
const dossierJeux = (run) => path.join(runs.dossierUser(run.id), "fulldex", "jeux");
const dossierSaves = (run) => path.join(runs.dossierUser(run.id), "saves");

const nomDeSauvegarde = (rom) => {
  const empreinte = crypto.createHash("sha1").update(fs.readFileSync(rom)).digest("hex");
  return CARTOUCHES[empreinte] ?? JEU;
};

/** Toute l'équipe reçoit l'expérience entière, comme dans les jeux récents. */
const EXPERIENCE_ENTIERE = 2;

/** Ce que FullDex ajoute au jeu reste éteint, sauf ce que le joueur demande. */
const reglagesGba = ({ multiExp = false, niveauLimite = false }) => ({
  exp_share: multiExp ? EXPERIENCE_ENTIERE : 0,
  level_cap: Number(niveauLimite),
  ff_speed: fulldex.VITESSE_RAPIDE,
  shiny_alert: 0,
  item_popups: 0,
  repel_prompt: 0,
  zoom: 0,
});

const GRANDE = 0x40000;
const PETITE = 0x8000;
const ENSEMBLE = GRANDE + PETITE;

const differences = (a, b) => {
  let n = 0;
  for (let i = 0; i < GRANDE; i += 4) if (a.readUInt32LE(i) !== b.readUInt32LE(i)) n++;
  return n;
};

/**
 * La mémoire de la console dans celle de FullDex. Il y fait tourner une seconde console, cachée, pour
 * enregistrer les musiques : son jeu n'avance jamais, sa grande mémoire ne change donc presque pas.
 */
class Lecteur {
  constructor(pid) {
    this.processus = processus.ouvrir(pid);
    this.consoles = new Map();
  }
  observer() {
    for (const { base, taille } of processus.zones(this.processus, ENSEMBLE)) {
      if (taille !== ENSEMBLE) continue;
      const image = processus.lire(this.processus, base, ENSEMBLE);
      if (!image) continue;
      const connue = this.consoles.get(base);
      const change = connue ? differences(connue.image, image) : 0;
      this.consoles.set(base, { image, total: (connue?.total ?? 0) + change });
    }
    const [premiere] = [...this.consoles].toSorted(([, a], [, b]) => b.total - a.total);
    this.base = premiere?.[1].total ? premiere[0] : null;
  }
  place(adresse) {
    return this.base + (adresse >= 0x03000000 ? GRANDE + (adresse & (PETITE - 1)) : adresse & (GRANDE - 1));
  }
  lire(adresse, taille) {
    const octets = this.base && processus.lire(this.processus, this.place(adresse), taille);
    if (!octets) throw new Error("Lecture impossible");
    return octets;
  }
  ecrire(adresse, octets) {
    if (this.base) processus.ecrire(this.processus, this.place(adresse), octets);
  }
  fermer() {
    processus.fermer(this.processus);
  }
}

const lecteurDe = (moi) => (moi.lecteur ??= new Lecteur(moi.proc.pid));
const petiteMemoire = (moi) => lecteurDe(moi).lire(0x03000000, PETITE);

module.exports = {
  ...fulldex,
  Lecteur,
  console: "gba",
  connait: (titre) => JEUX.test(titre),
  rom: mgba.rom,
  args: () => ["--rom", `partie/fulldex/jeux/${JEU}.gba`],
  preparer(run, rom, choix) {
    const programme = fulldex.dossier();
    const etats = path.join(programme, "states");
    fs.rmSync(etats, { recursive: true, force: true });
    fs.mkdirSync(etats, { recursive: true });
    fs.mkdirSync(dossierJeux(run), { recursive: true });
    fs.copyFileSync(rom, path.join(dossierJeux(run), `${JEU}.gba`));
    const nom = nomDeSauvegarde(rom);
    suivreNom(dossierSaves(run), nom);
    const communs = {
      ...fulldex.reglages(choix),
      roms_folder: "partie/fulldex/jeux",
      saves_folder: "partie/saves",
      setup_done: 1,
    };
    fs.writeFileSync(path.join(programme, "settings.cfg"), fulldex.ini(communs));
    fs.writeFileSync(path.join(programme, "gba-settings.ini"), fulldex.ini(reglagesGba(choix)));
    return {
      carte: fulldex.carteDe(choix),
      enfonces: 0,
      base: path.basename(rom, path.extname(rom)),
      transit: path.join(etats, `${nom}.ss`),
      etatMini: PETITE,
    };
  },
  async mesures(moi) {
    if (!moi.fenetres) return null;
    lecteurDe(moi).observer();
    if (!moi.lecteur.base) return { marche: false };
    const avant = petiteMemoire(moi);
    await attendre(60);
    return { marche: !avant.equals(petiteMemoire(moi)) };
  },
  async charger(moi, n) {
    fs.copyFileSync(runs.fichierEtat(moi.run, n), moi.transit);
    await fulldex.charge(moi);
    return true;
  },
  fini(run, moi) {
    fulldex.fini(run, moi);
    suivreNom(dossierSaves(run), moi.base);
    fs.rm(dossierJeux(run), { recursive: true, force: true }, () => {});
  },
  memoire: async (moi, famille) =>
    memoire.creer(
      famille,
      moi.run.titre,
      async (a, taille) => lecteurDe(moi).lire(a, taille),
      async (a, octets) => lecteurDe(moi).ecrire(a, octets),
    ),
};
