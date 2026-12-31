// Les familles de jeux : ceux d'une même famille partagent leurs fichiers, leurs options et leurs
// règles. Utilisé aussi par la page.
const GENERATION = {
  rs: 3,
  e: 3,
  frlg: 3,
  dp: 4,
  pt: 4,
  hgss: 4,
  nb: 5,
  nb2: 5,
  xy: 6,
  oras: 6,
  sm: 7,
  usum: 7,
};
const generation = (famille) => GENERATION[famille];
const consoleDe = (famille) => (generation(famille) < 4 ? "gba" : generation(famille) < 6 ? "ds" : "3ds");
/** Numéro du dernier Pokémon connu de ces jeux. */
const DERNIERS = { 3: 386, 4: 493, 5: 649, 6: 721, sm: 802, usum: 807 };
const dernierPokemon = (famille) => DERNIERS[famille] ?? DERNIERS[generation(famille)];
/**
 * Les règles d'IronMon sont communes à certains jeux : Diamant et Perle suivent Platine, Ultra-Soleil et
 * Ultra-Lune suivent Soleil et Lune.
 */
const reglesDe = (famille) => ({ usum: "sm", dp: "pt" })[famille] ?? famille;
module.exports = { GENERATION, generation, dernierPokemon, consoleDe, reglesDe };
