const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { execFile } = require("child_process");
const { traduire } = require("./options.cjs");
const { consoleDe } = require("./familles.cjs");
const { outils } = require("./outils.cjs");
const boss = require("./boss.cjs");
const { Souci, deplacer, lire, nettoyer } = require("./util.cjs");
const { t } = require("./langue.cjs");

// Dans l'appli installée, Java ne peut pas lire un jar rangé dans app.asar.
const jarOutil = () =>
  path
    .join(__dirname, "..", "outil-cartouche.jar")
    .replace("app.asar" + path.sep, "app.asar.unpacked" + path.sep);

function java(args, calme) {
  const dossier = outils.fvx.dossier();
  return new Promise((resoudre) => {
    const processus = execFile(
      path.join(dossier, outils.fvx.java),
      args,
      { cwd: dossier, windowsHide: true, maxBuffer: 64 << 20, timeout: 4 * 60000 },
      (e, out, err) => resoudre({ code: e ? (e.code ?? 1) : 0, out: String(out), err: String(err) }),
    );
    // Pendant une partie, le jeu passe d'abord.
    if (calme && processus.pid)
      try {
        os.setPriority(processus.pid, os.constants.priority.PRIORITY_LOW);
      } catch {}
  });
}

/**
 * Java reçoit ses arguments dans l'encodage Windows d'Europe de l'Ouest. Un « é » écrit par un Mac, en deux
 * caractères, n'y entre pas : ces arguments-là voyagent codés, et OutilCartouche les décode.
 */
const pourJava = (arg) => (/[^\u0000-\u00ff]/.test(arg) ? `utf8:${encodeURIComponent(arg)}` : arg);

const lancer = (calme, ...args) =>
  java(
    [
      ...outils.fvx.argsJava,
      "-Xmx4608M",
      "-cp",
      [jarOutil(), path.join(outils.fvx.dossier(), "UPR-FVX.jar")].join(path.delimiter),
      "OutilCartouche",
      ...args.map(pourJava),
    ],
    calme,
  );

const outil = (...args) => lancer(false, ...args);
const champ = (s, k) => (s.match(new RegExp(`^${k}=(.*)$`, "m")) || [])[1]?.trim();

const REFUS = {
  ENCRYPTED_ROM:
    "La ROM est chiffrée. Refais l'extraction de ta cartouche avec GodMode9 en choisissant la version déchiffrée (« decrypted »).",
  UNSUPPORTED_ROM: "Le randomizer ne reconnaît pas ce jeu.",
  EXTRA_MEMORY_NOT_AVAILABLE: "Il n'y a pas assez de mémoire libre. Ferme quelques programmes et réessaie.",
  UNREADABLE: "Le randomizer n'arrive pas à lire la ROM. Vérifie qu'aucun autre programme ne la bloque.",
};

async function verifier(rom) {
  const resultat = await outil("verifier", rom);
  const refus = champ(resultat.out, "ERREUR");
  if (!champ(resultat.out, "NOM"))
    throw Object.assign(
      new Souci(
        REFUS[refus] || "Le randomizer n'arrive pas à lire la ROM. L'extraction est peut-être incomplète.",
      ),
      // Un hack trop différent fait aussi planter FVX. Un manque de mémoire ne dit rien de la ROM.
      {
        inconnu:
          refus === "UNSUPPORTED_ROM" ||
          (!refus && /^Exception in thread/m.test(resultat.err) && !/OutOfMemory/.test(resultat.err)),
      },
    );
  return { nomFvx: champ(resultat.out, "NOM"), intacte: champ(resultat.out, "INTACTE") === "true" };
}

/** Réglages permis un par un, mais que le randomizer n'arrive pas à satisfaire ensemble. */
const CONTRADICTIONS = [
  [
    "CHROMATIQUES_INTROUVABLE",
    "Le taux de shiny ne marche pas avec cette version du jeu. Remets-le sur « D'origine ».",
  ],
  [
    "Could not randomize Evolutions",
    "Aucune évolution ne respecte tous tes réglages. Dans Évolutions, enlève « Garder un type en commun » ou « Force proche de l'original ».",
  ],
  [
    "available for trainers",
    "Il n'y a pas assez de Pokémon pour certains dresseurs. Dans Dresseurs, enlève « Seulement des Pokémon trouvables », ou choisis « Au hasard » pour les équipes.",
  ],
];

/** 48 bits : la taille utile d'une seed Java, et un nombre exact en JavaScript. */
const nouvelleSeed = () => crypto.randomBytes(6).readUIntBE(0, 6);

/**
 * Randomise vers `dossierMod` : des fichiers qui remplacent ceux du jeu pour la 3DS, une ROM entière
 * (jeu.nds, jeu.gba, jeu.gbc, jeu.gb) pour les autres consoles. La ROM d'origine est seulement lue. Rend le plus haut niveau
 * de chaque boss.
 */
async function randomiser({ rom, titre, famille, options, seed, dossierRun, dossierMod, calme = false }) {
  const args = traduire(options, famille);
  const reglages = path.join(dossierRun, "reglages.rnqs");

  // Une ROM entière ailleurs, un dossier de fichiers changés sur 3DS.
  const ext = { ds: ".nds", gba: ".gba", gbc: ".gbc", gb: ".gb" }[consoleDe(famille)];
  const sortie = path.join(dossierRun, "sortie" + (ext ?? ""));
  const resultat = await outil("reglages", reglages, ...args.fvx);
  if (resultat.code || !champ(resultat.out, "REGLAGES"))
    throw new Souci(
      t("Impossible de préparer les réglages du randomizer.") + "\n" + resultat.err.slice(0, 300),
    );
  fs.rmSync(sortie, { recursive: true, force: true });
  // FVX laisse son dossier temporaire derrière lui quand il est interrompu.
  for (const f of fs.readdirSync(outils.fvx.dossier()))
    if (f.startsWith("tmp_")) nettoyer(path.join(outils.fvx.dossier(), f));
  const code = await lancer(
    calme,
    "randomiser",
    rom,
    sortie,
    reglages,
    String(seed),
    ...args.cartouche,
    `boss=${boss.demande(famille)}`,
    `famille=${famille}`,
    `fiche=${path.join(dossierRun, "fiche.json")}`,
    `finales=${boss.demandeFinales(famille)}`,
  );
  fs.writeFileSync(path.join(dossierRun, "technique.log"), code.out + "\n" + code.err);
  // FVX range le mod dans un sous-dossier au nom du jeu.
  const produit = ext ? sortie : path.join(sortie, titre);
  const temoin = ext ? sortie : path.join(produit, "romfs");
  const contradiction = CONTRADICTIONS.find(([m]) => code.err.includes(m));
  if (contradiction) throw new Souci(contradiction[1]);
  if (code.code || champ(code.out, "RANDOMISE") !== String(seed) || !fs.existsSync(temoin))
    throw new Souci(
      "La randomisation a échoué. Les détails sont dans technique.log, dans le dossier de la run.",
    );
  fs.mkdirSync(ext ? dossierMod : path.dirname(dossierMod), { recursive: true });
  await deplacer(produit, ext ? path.join(dossierMod, "jeu" + ext) : dossierMod);
  nettoyer(sortie);
  if (fs.existsSync(sortie + ".log"))
    await deplacer(sortie + ".log", path.join(dossierRun, "journal-spoilers.log"));
  return (champ(code.out, "NIVEAUX") ?? "").split(",").map(Number);
}

/**
 * Images tirées de la ROM du joueur, sur son PC : [archive, fichier, position]. « logo » : titre
 * français. « fond » : illustration.
 */
const VISUELS = {
  "ultra-soleil": { logo: ["a/0/9/9", 22, 3789184] },
  "ultra-lune": { logo: ["a/0/9/9", 13, 2140544] },
  x: { fond: ["a/1/0/4", 0, 1164416] },
  y: { fond: ["a/1/0/4", 0, 1197312] },
  "rubis-omega": { fond: ["a/2/0/0", 0, 217984] },
  "saphir-alpha": { fond: ["a/2/0/0", 0, 217984] },
};

/** Sans gravité si une image manque : l'interface garde son dessin. */
async function visuels(jeu, dossier) {
  fs.mkdirSync(dossier, { recursive: true });
  for (const [genre, place] of Object.entries(VISUELS[jeu.cle] ?? {})) {
    const f = path.join(dossier, `${jeu.cle}-${genre}.png`);
    if (!fs.existsSync(f)) await outil("image", jeu.chemin, f, ...place.map(String));
  }
  // Jeux DS et GBA : tous les dessins de Pokémon d'un coup, en quelques secondes.
  if (jeu.heros) {
    const cible = path.join(dossier, "modeles", "v1", jeu.cle);
    fs.mkdirSync(cible, { recursive: true });
    await outil("dessins", jeu.chemin, cible, jeu.heros);
  }
  fs.writeFileSync(path.join(dossier, `${jeu.cle}.fait`), "");
}

const fichesEnCours = new Map();

/** Fiche des Pokémon du jeu d'origine : pour les parties normales, une seule par jeu. */
async function ficheOrigine(rom, famille, sortie) {
  // Une fiche d'avant les succès n'a pas l'équipe des derniers boss.
  // Un hack a plusieurs éditions : une ROM remplacée depuis demande une nouvelle fiche.
  const aJour = fs.existsSync(sortie) && fs.statSync(sortie).mtimeMs >= fs.statSync(rom).ctimeMs;
  if (aJour && fs.readFileSync(sortie, "utf8").includes('"finales":')) return true;
  // La fiche, les favoris et la banque peuvent la demander en même temps.
  if (!fichesEnCours.has(sortie))
    fichesEnCours.set(
      sortie,
      ecrireFiche(rom, famille, sortie).finally(() => fichesEnCours.delete(sortie)),
    );
  await fichesEnCours.get(sortie);
  return fs.existsSync(sortie);
}

/** Écrite à côté puis renommée : personne ne lit une fiche à moitié faite. */
async function ecrireFiche(rom, famille, sortie) {
  const brouillon = `${sortie}.tmp`;
  fs.mkdirSync(path.dirname(sortie), { recursive: true });
  const { code, err } = await outil("fiche", rom, famille, brouillon, boss.demandeFinales(famille));
  if (code === 0 && fs.existsSync(brouillon)) fs.renameSync(brouillon, sortie);
  else console.error("Fiche du jeu :", err);
}

/**
 * Le nom de chaque carte, en français puis en anglais. Un jeu DS ou GBA n'a que la langue de sa
 * cartouche.
 */
async function lieux(rom, famille, sortie) {
  if (!fs.existsSync(sortie)) {
    fs.mkdirSync(path.dirname(sortie), { recursive: true });
    await lancer(true, "lieux", rom, famille, sortie);
  }
  return lire(sortie, []);
}

module.exports = { pourJava, ficheOrigine, lieux, visuels, verifier, randomiser, nouvelleSeed };
