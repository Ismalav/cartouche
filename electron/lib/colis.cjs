// Le Pokémon qui voyage d'un joueur à l'autre. Ce qui arrive n'est jamais sûr : tout est contrôlé, et
// seul ce qui est connu est gardé.
const rom = require("./rom.cjs");
const { Souci } = require("./util.cjs");

/** Taille d'un Pokémon rangé, par génération. */
const TAILLES = { 3: 80, 4: 136, 5: 136, 6: 232, 7: 232 };
const TYPES = new Set(
  "NORMAL FIRE WATER ELECTRIC GRASS ICE FIGHTING POISON GROUND FLYING PSYCHIC BUG ROCK GHOST DRAGON DARK STEEL FAIRY".split(
    " ",
  ),
);
const TALENT_MAX = 300;
const PP_MAX = 64;
const TAUX_MAX = 65536;

const entier = (valeur, min, max) => Number.isInteger(valeur) && valeur >= min && valeur <= max;
const exiger = (condition) => {
  if (!condition) throw new Souci("Ce Pokémon est abîmé. L'échange est annulé.");
};

const attaque = (recue) =>
  recue && TYPES.has(recue.type) && entier(recue.pp, 0, PP_MAX) ? { type: recue.type, pp: recue.pp } : null;

/** Ce que la run d'origine avait changé, ou null. */
function changements(recus) {
  if (recus == null) return null;
  const { types, base, talent, attaques, niveau } = recus;
  exiger(Array.isArray(types) && entier(types.length, 1, 2) && types.every((type) => TYPES.has(type)));
  exiger(Array.isArray(base) && base.length === 6 && base.every((valeur) => entier(valeur, 0, 255)));
  exiger(Array.isArray(attaques) && attaques.length <= 4);
  return {
    types: [...types],
    base: [...base],
    talent: entier(talent, 1, TALENT_MAX) ? talent : null,
    attaques: attaques.map(attaque),
    niveau: entier(niveau, 1, 100) ? niveau : null,
  };
}

/** Ce qui part : ni le nom de la run, ni rien d'autre sur le joueur. */
function emballer({ octets, generation, jeu, chromatiques, propre }) {
  // Un hack a ses propres numéros : l'autre joueur lirait un Pokémon différent.
  if (rom.estHack(jeu)) throw new Souci("Un Pokémon d'un jeu modifié ne s'échange pas.");
  return {
    octets,
    generation,
    jeu: jeu ?? null,
    chromatiques: Number(chromatiques) || null,
    propre: propre ?? null,
  };
}

function deballer(colis) {
  exiger(colis && typeof colis === "object");
  const { octets, generation, jeu, chromatiques, propre } = colis;
  exiger(!rom.estHack(jeu));
  exiger(typeof octets === "string" && octets.length < 400 && Object.hasOwn(TAILLES, generation));
  const lus = Buffer.from(octets, "base64");
  exiger(lus.length === TAILLES[generation] && lus.toString("base64") === octets);
  return {
    octets,
    generation: Number(generation),
    ...(rom.TOUS.some((connu) => connu.cle === jeu) && { jeu }),
    ...(entier(chromatiques, 1, TAUX_MAX) && { chromatiques }),
    propre: changements(propre),
  };
}

module.exports = { emballer, deballer };
