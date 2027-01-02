// Images d'un jeu : celles de la ROM du joueur, celles de ses parties, ou la sienne. Rien n'est livré
// avec l'appli.
const fs = require("fs");
const path = require("path");
const logo = require("./logo.cjs");
const langue = require("./langue.cjs");
const chemins = require("./chemins.cjs");
const runs = require("./runs.cjs");
const { Souci } = require("./util.cjs");
const dossier = path.join(chemins.base, "visuels");
const TYPES = [".png", ".jpg", ".jpeg", ".webp"];
const siLa = (f) => (fs.existsSync(f) ? f : null);
const deRom = (cle, genre) => siLa(path.join(dossier, `${cle}-${genre}.png`));
const perso = (cle) => TYPES.map((t) => siLa(path.join(dossier, `${cle}-perso${t}`))).find(Boolean) ?? null;

function partie(cle, liste = runs.lister(), tempsMin = 0) {
  const candidates = liste
    .filter((r) => r.jeu === cle)
    .flatMap((run) =>
      runs
        .emplacements(run)
        .filter((e) => e.image && e.temps >= tempsMin)
        .map((e) => ({ date: e.date, f: runs.imageEtat(run.id, e.n) })),
    );
  return candidates.sort((a, b) => b.date - a.date)[0]?.f ?? null;
}

/** Le légendaire de chaque jeu, dessiné en grand depuis la ROM : espece-forme. */
const HEROS = {
  rouge: "6-0",
  bleu: "9-0",
  jaune: "25-0",
  or: "250-0",
  argent: "249-0",
  cristal: "245-0",
  rubis: "383-0",
  saphir: "382-0",
  emeraude: "384-0",
  "rouge-feu": "6-0",
  "vert-feuille": "3-0",
  x: "716-0",
  y: "717-0",
  "rubis-omega": "383-1",
  "saphir-alpha": "382-1",
  soleil: "791-0",
  lune: "792-0",
  "ultra-soleil": "800-1",
  "ultra-lune": "800-2",
  diamant: "483-0",
  perle: "484-0",
  platine: "487-1",
  heartgold: "250-0",
  soulsilver: "249-0",
  noir: "643-0",
  blanc: "644-0",
  noir2: "646-2",
  "boundless-black-2": "646-2",
  "emerald-legacy": "384-0",
  "inclement-emerald": "384-0",
  soulgold: "250-0",
  wishes: "998-0",
  "radical-red": "6-1",
  "renegade-platinum": "487-1",
  "blaze-black-2-redux": "646-2",
  blanc2: "646-1",
};

/** « auto » : le légendaire du jeu. « image » : l'illustration de la ROM, s'il y en a une. */
function fond(cle, choix, liste) {
  if (HEROS[cle] && (choix === "auto" || (choix === "image" && !deRom(cle, "fond"))))
    return { fichier: null, heros: HEROS[cle] + "-0-0-grand", genre: "heros", version: 1 };
  const fichier =
    choix === "dessin"
      ? null
      : choix === "perso"
        ? perso(cle)
        : choix === "partie"
          ? partie(cle, liste)
          : (deRom(cle, "fond") ?? partie(cle, liste, 15 * 60000));
  if (!fichier) return null;
  return {
    fichier,
    genre: fichier.startsWith(dossier) ? "image" : "partie",
    version: Math.trunc(fs.statSync(fichier).mtimeMs),
  };
}

function choisirPerso(cle, source) {
  const ext = path.extname(source).toLowerCase();
  if (!TYPES.includes(ext)) throw new Souci("Choisis une image PNG, JPG ou WebP.");
  if (fs.statSync(source).size > 30 << 20)
    throw new Souci("Cette image est trop lourde. Choisis-en une de moins de 30 Mo.");
  fs.mkdirSync(dossier, { recursive: true });
  for (const t of TYPES) fs.rmSync(path.join(dossier, `${cle}-perso${t}`), { force: true });
  fs.copyFileSync(source, path.join(dossier, `${cle}-perso${ext}`));
}

/** Une autre ROM prend la place de ce jeu. Les siennes seront refaites, l'image du joueur reste. */
function oublier(cle) {
  for (const genre of ["logo", "logo-fr", "logo-en", "fond"])
    fs.rmSync(path.join(dossier, `${cle}-${genre}.png`), { force: true });
  for (const temoin of ["fait", "logos"]) fs.rmSync(path.join(dossier, `${cle}.${temoin}`), { force: true });
}

const faits = (cle) => fs.existsSync(path.join(dossier, `${cle}.fait`));

/**
 * Logo du jeu dans la langue de l'appli. « logo » tout court : version française plus fine
 * d'Ultra-Soleil et Ultra-Lune.
 */
const logoDe = (cle) =>
  (langue.langue() === "en" ? ["logo-en", "logo-fr", "logo"] : ["logo", "logo-fr", "logo-en"])
    .map((g) => deRom(cle, g))
    .find(Boolean) ?? null;

/** Une adresse différente par image, sinon la page garderait l'ancienne en changeant de langue. */
const versionLogo = (cle) => {
  const f = logoDe(cle);
  return f ? `${path.basename(f, ".png")}-${Math.trunc(fs.statSync(f).mtimeMs)}` : null;
};

/**
 * Tire les logos de la ROM, une seule fois par jeu. Sans gravité si ça échoue : le nom du jeu reste
 * écrit. @returns {boolean} vrai s'il y a du nouveau
 */
function faireLogos({ cle, chemin, console: console = "3ds" }) {
  const fait = path.join(dossier, `${cle}.logos`);
  if (!["3ds", "ds", "gba"].includes(console) || fs.existsSync(fait) || !fs.existsSync(chemin)) return false;
  fs.mkdirSync(dossier, { recursive: true });
  for (const code of console === "3ds" ? ["fr", "en"] : ["fr"]) {
    try {
      const p =
        console === "3ds"
          ? logo.de3ds(chemin, code)
          : console === "ds"
            ? logo.deDs(chemin)
            : logo.deGba(chemin);
      if (p) fs.writeFileSync(path.join(dossier, `${cle}-logo-${code}.png`), p);
    } catch {}
  }
  fs.writeFileSync(fait, "");
  return true;
}

module.exports = {
  HEROS,
  logoDe,
  oublier,
  versionLogo,
  faireLogos,
  dossier,
  deRom,
  perso,
  fond,
  choisirPerso,
  faits,
};
