// Lit l'équipe, le combat et le sac des jeux Game Boy. Seuls les PV d'un Pokémon mort pour de bon y sont
// écrits.
// Places relevées dans pokered, pokegold et pokecrystal (pret), puis vérifiées en jeu sur Rouge et Or en
// français.
const { enReserve, plausible, monter } = require("./memoire-ds.cjs");
const { bits } = require("./badges.cjs");
const { generation } = require("./familles.cjs");

const PLACES = 6;
const OBJETS = 20;
const FIN_DE_LISTE = 0xff;
/** Les crans vont de 1 à 13 : 7 veut dire « rien de changé ». */
const CRAN_NEUTRE = 7;

/** Rouge et Bleu en anglais. Jaune et les autres langues décalent tout ce qui suit 0xCF00 du même écart. */
const KANTO = {
  nombre: 0xd163,
  eux: 0xd89c,
  genre: 0xd057,
  moiAuCombat: 0xd014,
  luiAuCombat: 0xcfe5,
  badges: 0xd356,
  sac: 0xd31d,
  carte: 0xd35e,
};
const ECARTS_KANTO = [0, -1, 5, 4];
/** Ces deux places ne bougent pas. */
const MA_PLACE = 0xcc2f;
const ATTAQUE_ADVERSE = 0xccf2;

const KANTO_CRANS = { mesCrans: 0xcd1a, sesCrans: 0xcd2e };

const JOHTO = {
  oa: {
    nombre: 0xda22,
    eux: 0xdd55,
    genre: 0xd116,
    moiAuCombat: 0xcb0c,
    luiAuCombat: 0xd0ef,
    mesCrans: 0xcbaa,
    sesCrans: 0xcbb2,
    badges: 0xd57c,
    sac: 0xd5b7,
    carte: 0xda00,
  },
  c: {
    nombre: 0xdcd7,
    eux: 0xd280,
    genre: 0xd22d,
    moiAuCombat: 0xc62c,
    luiAuCombat: 0xd206,
    mesCrans: 0xc6cc,
    sesCrans: 0xc6d4,
    badges: 0xd857,
    sac: 0xd892,
    carte: 0xdcb5,
  },
};

/** Où se trouve chaque valeur dans un Pokémon de l'équipe, puis dans celui qui est au combat. */
const FORMATS = {
  1: {
    equipe: { taille: 44, attaques: 8, dresseur: 12, potentiel: 27, pp: 29, niveau: 33, pv: 1, stats: 34 },
    combat: { taille: 29, attaques: 8, potentiel: 12, pp: 25, niveau: 14, pv: 1, stats: 15 },
  },
  2: {
    equipe: {
      taille: 48,
      objet: 1,
      attaques: 2,
      dresseur: 6,
      potentiel: 21,
      pp: 23,
      niveau: 31,
      pv: 34,
      stats: 36,
    },
    combat: { taille: 32, objet: 1, attaques: 2, potentiel: 6, pp: 8, niveau: 13, pv: 16, stats: 18 },
  },
};

/** Le jeu range la vitesse avant les attaques spéciales ; la génération 1 n'a qu'un Spécial. */
const ORDRE_STATS = { 1: [0, 1, 2, 4, 4, 3], 2: [0, 1, 2, 4, 5, 3] };
/** Attaque, défense, att. spé., déf. spé., vitesse, précision, esquive. */
const ORDRE_CRANS = { 1: [0, 1, 3, 3, 2, 4, 5], 2: [0, 1, 3, 4, 2, 5, 6] };

/** Shiny : Défense, Vitesse et Spécial à 10, et un de ces potentiels d'attaque. */
const POTENTIELS_BRILLANTS = [2, 3, 6, 7, 10, 11, 14, 15];
const estBrillant = (potentiel) =>
  (potentiel & 0xfff) === 0xaaa && POTENTIELS_BRILLANTS.includes(potentiel >> 12);

function decoder(octets, format, gen, donnees) {
  const interne = octets[0];
  const espece = gen === 1 ? (donnees?.internes?.[interne] ?? 0) : interne;
  const potentiel = octets.readUInt16BE(format.potentiel);
  const attaques = [0, 1, 2, 3]
    .map((i) => ({
      id: octets[format.attaques + i],
      pp: octets[format.pp + i] & 0x3f,
      plus: octets[format.pp + i] >> 6,
    }))
    .filter((attaque) => attaque.id);
  // Rien ne distingue deux Pokémon, sinon leur potentiel et leur premier dresseur.
  const pid = ((potentiel << 16) | (format.dresseur ? octets.readUInt16BE(format.dresseur) : 0)) >>> 0;
  return {
    cle: pid,
    pid,
    potentiel,
    espece,
    forme: 0,
    eclat: gen === 2 && estBrillant(potentiel) ? 0 : 0xffff,
    objet: format.objet ? octets[format.objet] : 0,
    attaques,
    niveau: octets[format.niveau],
    pv: octets.readUInt16BE(format.pv),
    stats: ORDRE_STATS[gen].map((rang) => octets.readUInt16BE(format.stats + rang * 2)),
  };
}

/** Au combat : les crans en plus, et ce que le jeu n'y répète pas laissé à la fiche de l'équipe. */
function auCombat(octets, crans, format, gen, donnees) {
  const { stats, pid: _, ...pokemon } = decoder(octets, format, gen, donnees);
  const combattant = {
    ...enReserve({ ...pokemon, stats }, donnees),
    potentiel: pokemon.potentiel,
    stats,
    boosts: ORDRE_CRANS[gen].map((rang) => crans[rang] - CRAN_NEUTRE),
  };
  return plausible(combattant, 252) ? combattant : null;
}

/** La place dans l'équipe de celui qui se bat. Morphing le déguise : on garde alors la dernière connue. */
function placeDe(combattant, equipe, connue) {
  const memes = equipe.flatMap((pokemon, i) =>
    pokemon.espece === combattant.espece &&
    pokemon.niveau === combattant.niveau &&
    pokemon.potentiel === combattant.potentiel
      ? [i]
      : [],
  );
  if (memes.includes(connue)) return connue;
  return memes[0] ?? connue;
}

const gardees = ["espece", "forme", "pv", "pvMax", "niveau", "boosts", "attaques", "stats"];
const surPlace = (pokemon, combattant) => ({
  ...pokemon,
  ...Object.fromEntries(gardees.map((cle) => [cle, combattant[cle]])),
});

/** « lire » et « ecrire » rendent une promesse. */
function creer(famille, titre, lire, ecrire) {
  const gen = generation(famille);
  const formats = FORMATS[gen];
  let adresses = gen === 2 ? JOHTO[famille] : null;
  let dernieres = [0, 0];
  let servies = new Map();

  async function liste(debut, donnees) {
    const octets = await lire(debut, 2 + PLACES + PLACES * formats.equipe.taille);
    const nombre = octets[0];
    if (nombre < 1 || nombre > PLACES || octets[1 + nombre] !== FIN_DE_LISTE) return [];
    const pokemons = [];
    for (let i = 0; i < nombre; i++) {
      const place = 2 + PLACES + i * formats.equipe.taille;
      const oeuf = octets[1 + i] !== octets[place];
      const pokemon = decoder(octets.subarray(place), formats.equipe, gen, donnees);
      if (!pokemon.espece || !pokemon.niveau || pokemon.niveau > 100) return [];
      pokemons.push({ ...pokemon, oeuf, adresse: debut + place });
    }
    return pokemons;
  }

  /** L'écart de cette version : celui où une vraie équipe apparaît. */
  async function situer(donnees) {
    for (const ecart of ECARTS_KANTO) {
      const equipe = await liste(KANTO.nombre + ecart, donnees);
      if (!equipe.length || equipe.some((pokemon) => pokemon.oeuf)) continue;
      const decalees = Object.entries(KANTO).map(([nom, place]) => [nom, place + ecart]);
      adresses = { ...Object.fromEntries(decalees), ...KANTO_CRANS };
      return equipe;
    }
    return [];
  }

  /** En génération 1, l'adversaire n'use pas ses PP : le jeu dit seulement quelle attaque il vient de faire. */
  async function noterAttaque(adversaire, place) {
    const id = (await lire(ATTAQUE_ADVERSE, 1))[0];
    const vues = servies.get(place) ?? new Set();
    servies.set(place, vues);
    if (adversaire.attaques.some((attaque) => attaque.id === id)) vues.add(id);
    return adversaire.attaques.map((attaque) =>
      vues.has(attaque.id) ? { ...attaque, pp: attaque.ppMax - 1 } : attaque,
    );
  }

  async function combattant(place, crans, donnees) {
    const format = formats.combat;
    return auCombat(await lire(place, format.taille), await lire(crans, 8), format, gen, donnees);
  }

  const genre = async () => (await lire(adresses.genre, 1))[0];

  return {
    equipe: (donnees) => (adresses ? liste(adresses.nombre, donnees) : situer(donnees)),
    async mettreKo({ adresse, pid }) {
      const octets = await lire(adresse, formats.equipe.taille);
      if (decoder(octets, formats.equipe, gen).pid === pid)
        await ecrire(adresse + formats.equipe.pv, Buffer.alloc(2));
    },
    async combat(equipe, donnees) {
      const sorte = equipe.length ? await genre() : 0;
      if (sorte !== 1 && sorte !== 2) {
        dernieres = [0, 0];
        servies = new Map();
        return null;
      }
      const moi = await combattant(adresses.moiAuCombat, adresses.mesCrans, donnees);
      const lui = await combattant(adresses.luiAuCombat, adresses.sesCrans, donnees);
      if (!moi || !lui) return null;
      const indice = gen === 1 ? (await lire(MA_PLACE, 1))[0] : dernieres[0];
      const maPlace = placeDe(moi, equipe, indice);
      const adversaires = sorte === 2 ? await liste(adresses.eux, donnees) : [];
      const saPlace = placeDe(lui, adversaires, dernieres[1]);
      dernieres = [maPlace, saPlace];
      if (!equipe[maPlace]) return null;
      if (gen === 1) lui.attaques = await noterAttaque(lui, saPlace);
      const miens = equipe.map((pokemon) => enReserve(pokemon, donnees));
      miens[maPlace] = surPlace(miens[maPlace], moi);
      // Les Pokémon des dresseurs ont tous le même potentiel : il ne dit pas si c'est une revanche.
      const eux = adversaires.length
        ? adversaires.map((pokemon) => ({ ...enReserve(pokemon, donnees), pid: 0 }))
        : [{ ...lui, pid: 0 }];
      if (!eux[saPlace]) return null;
      eux[saPlace] = surPlace(eux[saPlace], lui);
      return monter(equipe, miens, eux, equipe[maPlace].pid, saPlace);
    },
    async sac() {
      if (!adresses) return null;
      const octets = await lire(adresses.sac, 1 + OBJETS * 2);
      return Array.from({ length: Math.min(octets[0], OBJETS) }, (_, i) => ({
        id: octets[1 + i * 2],
        n: octets[2 + i * 2],
      })).filter((objet) => objet.id && objet.id !== FIN_DE_LISTE && objet.n < 100);
    },
    async badges() {
      if (!adresses) return null;
      const lus = bits(await lire(adresses.badges, gen));
      if (gen === 1) return lus;
      // Le jeu note Jasmine avant Chuck ; l'histoire les fait rencontrer dans l'autre sens.
      [lus[4], lus[5]] = [lus[5], lus[4]];
      return lus;
    },
    /** La génération 1 n'a qu'un numéro de carte ; ensuite, il y a un groupe puis une carte. */
    async lieu() {
      if (!adresses) return null;
      const octets = await lire(adresses.carte, gen);
      return gen === 1 ? octets[0] : octets.readUInt16BE(0);
    },
    sauvage: async () => (await genre()) === 1,
  };
}

module.exports = { creer, decoder, placeDe, FORMATS };
