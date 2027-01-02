// Le dossier de jeux : on le parcourt avec ses sous-dossiers et on range ce qu'on reconnaît par console.
// Lecture seule, rien n'est déplacé.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const rom = require("./rom.cjs");
const { deFichier } = rom;
const { Souci } = require("./util.cjs");
const { t } = require("./langue.cjs");

const CONSOLES = [
  ["3ds", "3DS"],
  ["switch", "Switch"],
  ["ds", "DS"],
  ["gba", "GBA"],
  ["gbc", "Game Boy Color"],
  ["gb", "Game Boy"],
];

const EXTENSIONS = {
  ".3ds": "3ds",
  ".cci": "3ds",
  ".cxi": "3ds",
  ".cia": "3ds",
  ".nds": "ds",
  ".gba": "gba",
  ".gb": "gb",
  ".gbc": "gbc",
  ".nsp": "switch",
  ".xci": "switch",
};

const ARCHIVES = new Set([".zip", ".7z", ".rar"]);
const MAX = 100000;
const PROFONDEUR = 12;

/** Sortie au Japon seulement : le randomizer la lit, mais ses données ne sont pas celles des autres. */
const TITRES = [["POKEMON GREEN", "Pokémon Vert"]];
/** Une ROM entière par jeu : sa somme de contrôle dit si elle a été modifiée. */
const GAME_BOY = new Set(["gbc", "gb"]);

const POKEMON = /pok[eé]mon/i;
function entete(fichier, taille) {
  const descripteur = fs.openSync(fichier, "r");
  try {
    const b = Buffer.alloc(taille);
    return b.subarray(0, fs.readSync(descripteur, b, 0, taille, 0)).toString("latin1");
  } finally {
    fs.closeSync(descripteur);
  }
}

/** Nom d'un jeu que Cartouche ne lance pas encore, ou null si ce n'est pas un Pokémon. */
function nommer(fichier, console_) {
  const nom = path.basename(fichier);
  if (console_ === "switch")
    return POKEMON.test(nom) && !/\b(update|dlc)\b|\[[0-9a-f]{13}(?!000)[0-9a-f]{3}\]/i.test(nom)
      ? { nom: deFichier(fichier), connu: false }
      : null;
  const tete = entete(fichier, 0x150);
  const connu = console_ === "gb" && TITRES.find(([x]) => tete.slice(0x134, 0x144).startsWith(x))?.[1];
  return connu
    ? { nom: connu, connu: true }
    : rom.semblePokemon(nom)
      ? { nom: deFichier(fichier), connu: false }
      : null;
}

const cleDe = (c, f) => `${c}-${crypto.createHash("sha256").update(f).digest("hex").slice(0, 12)}`;

async function* fichiers(dossier) {
  const pile = [[dossier, 0]];
  let vus = 0;
  while (pile.length) {
    const [courant, profondeur] = pile.pop();
    let entrees;
    try {
      entrees = await fs.promises.readdir(courant, { withFileTypes: true });
    } catch (e) {
      if (profondeur) continue;
      throw new Souci("Ce dossier est introuvable ou le système refuse de l'ouvrir.");
    }
    for (const x of entrees.sort((a, b) => a.name.localeCompare(b.name))) {
      if (++vus > MAX)
        throw new Souci("Ce dossier contient trop de fichiers. Choisis plutôt celui où tu ranges tes jeux.");
      if (x.isDirectory()) {
        if (profondeur < PROFONDEUR && !/^[.$]|^System Volume Information$/i.test(x.name))
          pile.push([path.join(courant, x.name), profondeur + 1]);
      } else if (x.isFile()) yield path.join(courant, x.name);
    }
  }
}

/** Les jeux du dossier avec leur taille et leur date, sans les ouvrir : de quoi savoir s'il a changé. */
async function releve(dossier) {
  const trouves = [];
  for await (const fichier of fichiers(dossier)) {
    if (!EXTENSIONS[path.extname(fichier).toLowerCase()]) continue;
    const x = await fs.promises.stat(fichier).catch(() => null);
    if (x) trouves.push(`${fichier}|${x.size}|${x.mtimeMs}`);
  }
  return trouves.sort().join("\n");
}

/**
 * @returns {{ roms: object[], autres: { cle: string, console: string, nom: string, chemin: string }[],
 * soucis: { fichier: string, texte: string }[], ignores: number, archives: number, doubles: number }}
 */
async function parcourir(dossier) {
  const bilan = { roms: [], autres: [], soucis: [], ignores: 0, archives: 0, doubles: 0 };
  const pris = new Set();
  for await (const fichier of fichiers(dossier)) {
    const ext = path.extname(fichier).toLowerCase();
    const console = EXTENSIONS[ext];
    if (ARCHIVES.has(ext)) {
      bilan.archives++;
      continue;
    }
    if (!console) continue;
    try {
      if (console !== "switch") {
        if (ext === ".cia" && !rom.semblePokemon(fichier)) {
          bilan.ignores++;
          continue;
        }
        let x;
        try {
          x = rom.analyser(fichier);
          // Un jeu Game Boy modifié : reconnu, mais pas pris à la place de l'original.
          if (GAME_BOY.has(console) && !x.connue) x = null;
        } catch (e) {
          if (console === "3ds" || !e.autreJeu || !nommer(fichier, console)) throw e;
        }
        if (!x) {
          bilan.autres.push({
            cle: cleDe(console, fichier),
            console,
            nom: nommer(fichier, console)?.nom ?? deFichier(fichier),
            chemin: fichier,
          });
          continue;
        }
        // Même code, autre contenu : une autre langue, ou un jeu modifié. L'ajout les départage.
        if (x.libre && !x.pokemon) bilan.ignores++;
        else if (bilan.roms.some((y) => y.empreinte === x.empreinte && y.taille === x.taille))
          bilan.doubles++;
        else bilan.roms.push(x);
        continue;
      }
      const x = nommer(fichier, console);
      if (!x) {
        bilan.ignores++;
        continue;
      }
      // Une deuxième version du même jeu garde le nom de son fichier : autre langue, ou jeu modifié.
      const deja = pris.has(console + x.nom);
      pris.add(console + x.nom);
      bilan.autres.push({
        cle: cleDe(console, fichier),
        console,
        nom: deja && x.connu ? deFichier(fichier) : x.nom,
        chemin: fichier,
      });
    } catch (erreur) {
      if (erreur.autreJeu) bilan.ignores++;
      else
        bilan.soucis.push({
          fichier: path.relative(dossier, fichier),
          texte: erreur instanceof Souci ? erreur.message : t("Impossible de lire ce fichier."),
        });
    }
  }
  const k = (x) => CONSOLES.findIndex((y) => y[0] === x.console);
  bilan.autres.sort((a, b) => k(a) - k(b) || a.nom.localeCompare(b.nom));
  return bilan;
}

module.exports = { CONSOLES, TITRES, parcourir, releve, deFichier };
