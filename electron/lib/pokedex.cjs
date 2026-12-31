// La catégorie et la description de chaque Pokémon, lues dans un jeu 3DS du joueur, en français et en
// anglais. La première lecture est gardée.
const fs = require("fs");
const path = require("path");
const chemins = require("./chemins.cjs");
const { dernierPokemon } = require("./familles.cjs");
const { textes, PLACES } = require("./objets.cjs");
const { Rom } = require("./romfs.cjs");
const { lire, ecrire } = require("./util.cjs");

const PIKACHU = 25;
const SOURIS = /^(Pokémon\sSouris|Mouse\sPokémon)$/;
/** Le deuxième jeu de chaque paire a ses propres descriptions, rangées après celles du premier. */
const SECONDS = ["y", "saphir-alpha", "lune", "ultra-lune"];

const uneLigne = (texte) => texte.replace(/\s*\n\s*/g, " ").trim();

function lireLangue(archive) {
  const listes = [];
  for (let i = 0; i < archive.n; i++) {
    try {
      listes.push(textes(archive.fichier(i)));
    } catch {} // ce n'est pas un fichier de textes
  }
  const categories = listes.find((l) => SOURIS.test(l[PIKACHU]));
  if (!categories) throw new Error("Catégories absentes");
  const descriptions = listes.filter(
    (l) => l.length >= categories.length - 1 && !l[0] && l[PIKACHU]?.length > 40,
  );
  return { categories, descriptions: descriptions.slice(0, 2).map((l) => l.map(uneLigne)) };
}

function lirePokedex(chemin, famille) {
  const rom = new Rom(chemin);
  try {
    const [fr, en] = PLACES[famille].slice(0, 2).map((archive) => lireLangue(rom.garc(archive)));
    return { fr, en };
  } finally {
    rom.fermer();
  }
}

const ouverts = new Map(); // famille → textes, ou null si la ROM n'a pas pu être lue

function pokedexDe({ cle, chemin, famille }) {
  if (ouverts.has(famille)) return ouverts.get(famille);
  const garde = path.join(chemins.commun, `pokedex-${famille}.json`);
  let lu = null;
  try {
    lu = fs.existsSync(garde) ? lire(garde) : lirePokedex(chemin, famille);
    if (!fs.existsSync(garde)) ecrire(garde, lu);
  } catch (erreur) {
    console.error("Pokédex :", cle, erreur.message);
  }
  ouverts.set(famille, lu);
  return lu;
}

/**
 * « jeux » : du plus voulu au moins voulu. Les jeux d'Alola ne décrivent que leurs propres Pokémon : pour
 * les autres, on continue de chercher. Null si aucun jeu 3DS ne connaît ce Pokémon.
 */
function notice(jeux, espece, langue) {
  let sansTexte = null;
  for (const jeu of jeux) {
    if (!PLACES[jeu.famille] || espece > dernierPokemon(jeu.famille)) continue;
    const lu = pokedexDe(jeu)?.[langue];
    if (!lu) continue;
    const descriptions = lu.descriptions[SECONDS.includes(jeu.cle) ? 1 : 0] ?? lu.descriptions[0];
    const texte = descriptions?.[espece];
    const categorie = lu.categories[espece];
    if (texte) return { categorie, texte, jeu: jeu.cle };
    sansTexte ??= { categorie, texte: "", jeu: jeu.cle };
  }
  return sansTexte;
}

module.exports = { notice };
