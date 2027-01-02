// Ce qui dépend des règles choisies pour une run : limites de niveau, IronMon, starter, soins.
const path = require("path");
const fs = require("fs");
const rom = require("../lib/rom.cjs");
const options = require("../lib/options.cjs");
const REGLES = require("../lib/regles.json");
const runs = require("../lib/runs.cjs");
const favoris = require("../lib/favoris.cjs");
const chemins = require("../lib/chemins.cjs");
const fvx = require("../lib/fvx.cjs");
const { BOSS, limites } = require("../lib/boss.cjs");
const { t } = require("../lib/langue.cjs");
const { reglesDe: reglesJeu } = require("../lib/familles.cjs");
const { lire, Souci } = require("../lib/util.cjs");
const { reglages, langueVoulue } = require("./reglages.cjs");
const { jeuxConnus } = require("./jeux.cjs");

/** Prochain boss et niveau à ne pas dépasser, pour les runs qui jouent avec des limites. */
function limiteDe(run) {
  if (!options.avecLimites(run.options, rom.famille(run.jeu)) || !run.niveaux?.length) return null;
  const rang = run.boss ?? 0;
  const liste = BOSS[rom.famille(run.jeu)];
  const boss = liste[rang];
  return {
    rang,
    total: liste.length,
    niveau: boss ? limites(run.niveaux)[rang] : 100,
    nom: boss ? t(boss.nom) : null,
    lieu: boss ? t(...boss.lieu) : "",
  };
}

/** Règles d'IronMon d'une run : chaque niveau reprend celles des précédents. */
function reglesDe(run) {
  const rang = ["standard", "ultimate", "kaizo", "survie"].indexOf(run.options?.ironmon);
  if (rang < 0) return null;
  const famille = rom.famille(run.jeu);
  const duJeu = (niveau) => REGLES.jeux[famille]?.[niveau] ?? REGLES.jeux[reglesJeu(famille)][niveau] ?? [];
  const regles = ["standard", "ultimate", "kaizo", "survie"].slice(0, rang + 1).map((niveau) => ({
    nom: options.IRONMON[niveau],
    regles: [...REGLES[niveau], ...duJeu(niveau)].map((x) => t(x)),
  }));
  return regles.reverse();
}

/**
 * Le starter à prendre selon les règles d'IronMon, pour la partie en cours. Gardé en mémoire : la fiche
 * de la run est un gros fichier.
 */
let dernierTirage = { cle: "" };

function tirageDe(choix) {
  if (!choix) return null;
  const run = runs.obtenir(choix.run);
  const miens = reglages().favoris;
  const cle = JSON.stringify([run.id, run.options?.ironmon, miens, langueVoulue()]);
  if (dernierTirage.cle === cle) return dernierTirage.v;
  let niveauStarter = null;
  if (reglesDe(run)) {
    const famille = rom.famille(run.jeu);
    const fiche = lire(path.join(runs.dossier(run.id), "fiche.json"), null);
    const x =
      fiche &&
      favoris.tirage({
        id: run.id,
        famille,
        niveau: run.options.ironmon,
        starters: fiche.starters,
        especes: fiche.especes,
        favoris: miens,
      });
    const nom = (n) => fiche.especes[n]?.n[langueVoulue() === "en" ? 1 : 0] ?? "";
    if (x)
      niveauStarter = {
        favoris: x.favoris.map((favori) => ({
          nom: nom(favori.num),
          place: favori.place,
          origine: nom(x.origine[favori.place]),
        })),
        hasard: { place: x.hasard, origine: nom(x.origine[x.hasard]) },
      };
  }
  dernierTirage = { cle, v: niveauStarter };
  return niveauStarter;
}

/**
 * Tous les Pokémon d'un jeu. Sans jeu, pour choisir ses favoris : de préférence un jeu de la génération
 * 7, qui les connaît tous.
 */
async function especes(cle) {
  const presents = jeuxConnus().filter((j) => fs.existsSync(j.chemin));
  const reference = cle
    ? presents.find((jeu) => jeu.cle === cle)
    : (presents.find((x) => ["sm", "usum"].includes(rom.famille(x.cle))) ?? presents[0]);
  if (!reference) throw new Souci("Ajoute d'abord un jeu.");
  const fichier = path.join(chemins.commun, `fiche-${rom.famille(reference.cle)}.json`);
  await fvx.ficheOrigine(reference.chemin, rom.famille(reference.cle), fichier);
  return { jeu: reference.cle, l: lire(fichier, { especes: {} }).especes };
}

/**
 * Les runs créées avant les options détaillées n'ont que leur préréglage : on reprend celui
 * d'aujourd'hui.
 */
const optionsDe = (run) =>
  run.options
    ? Object.hasOwn(run.options, "starters")
      ? (options.PREREGLAGES[run.prereglage] ?? options.PREREGLAGES.hardcore)
      : options.completer(run.options)
    : null;

/**
 * Survival : 10 soins au Centre Pokémon, un de plus après le 8e badge, et sept pour Kanto après la Ligue
 * de Johto.
 */
const soinsDe = (run) =>
  run.options?.ironmon === "survie"
    ? {
        faits: run.soins ?? 0,
        max: 10 + (run.soinPlus ? 1 : 0) + (run.soinLigue ? 7 : 0),
        plus: !!run.soinPlus,
        ligue: reglesJeu(rom.famille(run.jeu)) === "hgss" ? !!run.soinLigue : null,
      }
    : null;

const phraseLimite = (l) =>
  l.nom ? t`Niveau max ${l.niveau} avant ${l.nom}` : t("Dernier boss battu. Bravo !");

module.exports = { limiteDe, phraseLimite, reglesDe, tirageDe, especes, optionsDe, soinsDe };
