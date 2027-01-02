// Lit l'équipe, le combat et le sac des jeux DS dans la mémoire de melonDS. Seuls y sont
// écrits les PV d'un Pokémon mort pour de bon et les objets d'événement.
// Places relevées dans NDS-Ironmon-Tracker (Brian0255, GPL-3.0) pour les cartouches américaines. Selon
// la langue, tout se décale : le décalage est mesuré ici.
const { processus } = require("./plateforme/index.cjs");
const { ORDRES, chiffre, zero } = require("./memoire.cjs");
const { bits } = require("./badges.cjs");
const { generation } = require("./familles.cjs");
const { attendre } = require("./util.cjs");
const TAILLE = 0x400000;
/** FullDex double la mémoire de la console pour Noir 2 et Blanc 2. */
const TAILLES = [TAILLE, 2 * TAILLE];
/** Place du code du jeu, comptée depuis la fin de la mémoire. */
const CODE = 0x200 - 0x0c;
const DEBUT = 8;
const BLOC = 32;
const FIN = DEBUT + 4 * BLOC;
/** Une relecture après ce délai, au plus tant de lectures. Le jeu finit d'habitude en moins de 1 ms. */
const DELAI = 5;
const LECTURES = 6;
const PV = 0x8e;

/** Trouve la mémoire de la DS dans celle de melonDS : la console y garde l'en-tête de la cartouche. */
function ouvrir(pid, code) {
  const processusJeu = processus.ouvrir(pid);
  for (const { base, taille: place } of processus.zones(processusJeu, TAILLE)) {
    const taille = TAILLES.find(
      (t) => t <= place && processus.lire(processusJeu, base + t - CODE, 4)?.toString("latin1") === code,
    );
    if (taille)
      return {
        lire: (a, n) => processus.lire(processusJeu, base + (a & (taille - 1)), n) ?? Buffer.alloc(n),
        ecrire: (a, octets) => processus.ecrire(processusJeu, base + (a & (taille - 1)), octets),
        fermer: () => processus.fermer(processusJeu),
      };
  }
  processus.fermer(processusJeu);
  return null;
}

const vide = (brut) => !brut.readUInt32LE(0) && !brut.readUInt16LE(6);

/**
 * La somme de contrôle ne couvre pas le niveau, les PV et les statistiques. Le jeu les déchiffre sur
 * place un court instant : les déchiffrer une seconde fois donne n'importe quoi.
 */
function possible(clair) {
  const u16 = (i) => clair.readUInt16LE(i);
  const niveau = clair[0x8c];
  const pvMax = u16(0x90);
  return (
    !u16(0x8a) && // le haut du statut, toujours vide
    niveau > 0 &&
    niveau <= 100 &&
    pvMax > 0 &&
    u16(PV) <= pvMax &&
    [0x90, 0x92, 0x94, 0x96, 0x98, 0x9a].every((i) => u16(i) < 1000)
  );
}

/**
 * Déchiffre un Pokémon des générations 4 et 5. Rend null si l'emplacement est vide ou si le jeu est en
 * train d'y toucher.
 */
function dechiffrer(brut, especes = 650) {
  const pid = brut.readUInt32LE(0);
  const somme = brut.readUInt16LE(6);
  if (vide(brut)) return null;
  const octets = Buffer.from(brut);
  const clair = Buffer.from(brut);
  chiffre(octets, DEBUT, FIN, somme);
  chiffre(octets, FIN, octets.length, pid);
  octets.copy(clair, FIN, FIN);
  const ordre = ORDRES[((pid >>> 13) & 31) % 24];
  for (let i = 0; i < 4; i++)
    octets.copy(clair, DEBUT + i * BLOC, DEBUT + ordre[i] * BLOC, DEBUT + (Number(ordre[i]) + 1) * BLOC);
  let total = 0;
  for (let i = DEBUT; i < FIN; i += 2) total = (total + clair.readUInt16LE(i)) & 0xffff;
  const espece = clair.readUInt16LE(8);
  return total === somme && espece > 0 && espece < especes && possible(clair) ? clair : null;
}

/** Le nom du dresseur d'origine. La génération 4 a sa propre table : seuls lettres et chiffres sont lus. */
function dresseur(bloc, gen) {
  let nom = "";
  for (let i = 0x68; i < 0x78; i += 2) {
    const c = bloc.readUInt16LE(i);
    if (!c || c === 0xffff) break;
    if (gen === 5) nom += String.fromCharCode(c);
    else if (c >= 0x121 && c < 0x12b) nom += c - 0x121;
    else if (c >= 0x12b && c < 0x145) nom += String.fromCharCode(65 + c - 0x12b);
    else if (c >= 0x145 && c < 0x15f) nom += String.fromCharCode(97 + c - 0x145);
  }
  return nom;
}

/**
 * Les Pokémon rangés à partir de « a », jusqu'à la première place vide. Si le jeu est en train d'en
 * toucher un, on relit tout un peu plus tard. S'il n'en finit pas, la liste s'arrête avant lui.
 */
async function lireListe(lire, a, taille, nombre, format) {
  if (!nombre) return [];
  for (let lecture = 1; ; lecture++) {
    const octets = await lire(a, taille * nombre);
    const places = Array.from({ length: nombre }, (_, i) => octets.subarray(i * taille, (i + 1) * taille));
    const clairs = places.map((place) => format.dechiffrer(place));
    const fin = clairs.indexOf(null);
    if (fin < 0 || format.vide(places[fin]) || lecture === LECTURES)
      return clairs.slice(0, fin < 0 ? nombre : fin);
    await attendre(DELAI);
  }
}

/** « decoder » : ce qui rend un Pokémon lisible, selon le jeu. */
const lireDs = async (lire, a, taille, nombre, gen, decoder = dechiffrer) =>
  (await lireListe(lire, a, taille, nombre, { dechiffrer: decoder, vide })).map((clair, i) => ({
    ...decrire(clair, gen),
    adresse: a + i * taille,
  }));

function decrire(bloc, gen) {
  const u16 = (i) => bloc.readUInt16LE(i);
  const pid = bloc.readUInt32LE(0);
  const genes = bloc.readUInt32LE(0x38);
  return {
    cle: pid,
    pid,
    espece: u16(8),
    forme: bloc[0x40] >> 3,
    femelle: !!(bloc[0x40] & 2),
    sansSexe: !!(bloc[0x40] & 4),
    eclat: u16(0x0c) ^ u16(0x0e) ^ u16(0) ^ u16(2),
    objet: u16(0x0a),
    exp: bloc.readUInt32LE(0x10),
    talent: bloc[0x15],
    nature: gen === 5 ? bloc[0x41] : pid % 25,
    // Où il a été attrapé. Platine, HeartGold et SoulSilver ont leur propre case, vide dans les autres.
    zone: (gen === 4 && u16(0x46)) || u16(0x80),
    oeuf: !!((genes >>> 30) & 1),
    genes: (genes & 0x3fffffff) >>> 0,
    dresseur: dresseur(bloc, gen),
    attaques: [0, 1, 2, 3]
      .map((i) => ({ id: u16(0x28 + i * 2), pp: bloc[0x30 + i], plus: bloc[0x34 + i] }))
      .filter((a) => a.id),
    etat: bloc.readUInt32LE(0x88),
    niveau: bloc[0x8c],
    pv: u16(PV),
    stats: [0x90, 0x92, 0x94, 0x98, 0x9a, 0x96].map(u16),
  };
}

/** Les Balls, de la Master Ball à l'Honor Ball et la suite, puis celles de Johto et la Rêve Ball. */
const estBall = (id) => (id >= 1 && id <= 16) || (id >= 492 && id <= 500) || id === 576;
const aDesBalls = (contenu) => poche(contenu).some((x) => estBall(x.id));

const maxPp = (attaque, donnees) => {
  const d = donnees?.attaques[attaque.id];
  return d ? d[6] + Math.floor((d[6] * (attaque.plus ?? 0)) / 5) : attaque.pp;
};

/** Un Pokémon hors du terrain, comme un combattant sans changement de statistiques. */
const enReserve = (pokemon, donnees) => ({
  pid: pokemon.pid,
  espece: pokemon.espece,
  forme: pokemon.forme,
  femelle: pokemon.femelle,
  sansSexe: pokemon.sansSexe,
  eclat: pokemon.eclat,
  pv: pokemon.pv,
  pvMax: pokemon.stats[0],
  objet: pokemon.objet,
  talent: pokemon.talent,
  niveau: pokemon.niveau,
  boosts: [0, 0, 0, 0, 0, 0, 0],
  attaques: pokemon.attaques.map((a) => ({ id: a.id, pp: a.pp, ppMax: maxPp(a, donnees) })),
});

const plausible = (combattant, especes = 650) =>
  combattant.espece > 0 &&
  combattant.espece < especes &&
  combattant.pvMax > 0 &&
  combattant.pvMax < 1000 &&
  combattant.pv <= combattant.pvMax &&
  combattant.niveau > 0 &&
  combattant.niveau <= 100 &&
  combattant.boosts.every((x) => x >= -6 && x <= 6) &&
  combattant.attaques.length > 0;

/** Range les adversaires avec leur « actif » ; null si rien ne tient debout. */
function monter(equipe, miens, eux, moiActif, euxActif) {
  const moi = equipe.map((p) => miens.find((x) => x.pid === p.pid));
  if (!moi.length || moi.some((x) => !x) || !eux.length) return null;
  moi.actif = moi.findIndex((x) => x.pid === moiActif);
  eux.actif = euxActif;
  return moi.actif < 0 || !eux[euxActif] ? null : { moi, eux };
}

/** La sauvegarde en mémoire, avec les mêmes places que dans le fichier. */
const aPartirDe = (debut, lire, ecrire) => ({
  lire: (ou, taille) => lire(debut + ou, taille),
  ecrire: (ou, octets) => ecrire(debut + ou, octets),
});

/** « decoder » : ce qui rend un Pokémon lisible, selon le jeu. */
const faiseurDeKo =
  (taille, decoder, lire, ecrire) =>
  ({ adresse, pid }) => {
    const brut = lire(adresse, taille);
    const clair = decoder(brut);
    if (clair?.readUInt32LE(0) === pid)
      ecrire(adresse + PV, zero(brut.readUInt16LE(PV), clair.readUInt16LE(PV)));
  };

/* ---- Génération 4 : tout est rangé derrière un même pointeur. ---- */
const QUATRE = {
  dp: {
    pointeur: 0xb70,
    equipe: 0x2ac,
    badges: [0x292],
    lieu: 0x144c,
    dresseur: 0x42a8e,
    miens: 0x4c7d8,
    eux: 0x4cd88,
    terrain: 0x48580,
    sac: 0xd54,
    sauvegarde: 0x214,
    sacCombat: 0x4546c,
  },
  pt: {
    pointeur: 0xba8,
    equipe: 0xb4,
    badges: [0x96],
    lieu: 0x239b0,
    dresseur: 0x4189e,
    miens: 0x4b8ac,
    eux: 0x4be5c,
    terrain: 0x475b8,
    sac: 0xb60,
    sauvegarde: 0x14,
    sacCombat: 0x442bc,
  },
  hgss: {
    pointeur: 0xba8,
    equipe: 0xa8,
    badges: [0x8e, 0x93],
    lieu: 0x25fe4,
    dresseur: 0x440aa,
    miens: 0x4ea98,
    eux: 0x4f068,
    terrain: 0x49e14,
    sac: 0xb74,
    sauvegarde: 0x10,
    sacCombat: 0x46ad8,
  },
};
// Renegade Platinum range sa mémoire comme Platine.
QUATRE.rp = QUATRE.pt;

const POKE4 = 236;
const STRUCT = 0xc0;

function quatre(adresses, lire, ecrire) {
  let base = 0;
  const u32 = (a) => lire(a, 4).readUInt32LE(0);
  const enRam = (a) => a >= 0x02000000 && a < 0x02400000;
  const nombre = (b) => {
    const n = u32(b + adresses.equipe - 4);
    return n >= 1 && n <= 6 ? n : 0;
  };
  const liste = (a, combien) => lireDs(lire, a, POKE4, combien, 4);
  const bonne = (b) => enRam(b) && nombre(b) && !!dechiffrer(lire(b + adresses.equipe, POKE4));
  function trouver() {
    base = 0;
    // La place du pointeur bouge un peu d'une langue à l'autre.
    for (const a of [adresses.pointeur, ...Array.from({ length: 0x60 }, (_, i) => 0xb00 + i * 4)]) {
      const pointeur = u32(a);
      if (!enRam(pointeur)) continue;
      const b = u32(pointeur + 0x20);
      if (bonne(b)) return (base = b);
    }
    return 0;
  }
  function terrain(k, donnees) {
    const octets = lire(base + adresses.terrain + k * STRUCT, STRUCT);
    const u16 = (i) => octets.readUInt16LE(i);
    const crans = [...octets.subarray(0x18, 0x20)].map((x) => x - 6);
    // Ordre du jeu : PV, attaque, défense, vitesse, att. spé., déf. spé., précision, esquive.
    const combattant = {
      pid: octets.readUInt32LE(0x68),
      espece: u16(0),
      forme: octets[0x26] & 31,
      pv: u16(0x4c),
      pvMax: u16(0x50),
      objet: u16(0x78),
      talent: octets[0x27],
      niveau: octets[0x34],
      boosts: [crans[1], crans[2], crans[4], crans[5], crans[3], crans[6], crans[7]],
      attaques: [0, 1, 2, 3]
        .map((i) => ({ id: u16(0xc + i * 2), pp: octets[0x2c + i], plus: octets[0x30 + i] }))
        .filter((a) => a.id),
    };
    combattant.attaques = combattant.attaques.map((a) => ({ id: a.id, pp: a.pp, ppMax: maxPp(a, donnees) }));
    return plausible(combattant) ? combattant : null;
  }
  return {
    async equipe() {
      const connue = base ? await liste(base + adresses.equipe, nombre(base)) : [];
      if (connue.length) return connue;
      const b = trouver();
      return b ? liste(b + adresses.equipe, nombre(b)) : [];
    },
    mettreKo: faiseurDeKo(POKE4, dechiffrer, lire, ecrire),
    async combat(equipe, donnees) {
      if (!base) return null;
      const moi = terrain(0, donnees);
      const eux = terrain(1, donnees);
      if (!moi || !eux) return null;
      const miens = (await liste(base + adresses.miens, equipe.length)).map((p) => enReserve(p, donnees));
      const adversaires = await liste(base + adresses.eux, 6);
      const equipeAdverse = adversaires.map((p) => enReserve(p, donnees));
      const i = adversaires.findIndex((p) => p.pid === eux.pid);
      const place = miens.findIndex((p) => p.pid === moi.pid);
      if (i < 0 || place < 0) return null;
      const { objet: _o, ...sur } = moi;
      const { objet: _p, ...sien } = eux;
      miens[place] = { ...miens[place], ...sur };
      equipeAdverse[i] = { ...equipeAdverse[i], ...sien };
      return monter(equipe, miens, equipeAdverse, moi.pid, i);
    },
    sac(combat) {
      return base ? poche(lire(base + (combat ? adresses.sacCombat : adresses.sac), (40 + 64) * 4)) : null;
    },
    /** Les Balls suivent les soins et les baies. */
    balls: () => !!base && aDesBalls(lire(base + adresses.sac + (40 + 64) * 4, 24 * 4)),
    badges: () => (base ? adresses.badges.flatMap((o) => bits(lire(base + o, 1))) : null),
    /** 0 : aucune carte n'est encore chargée. */
    lieu: () => (base && lire(base + adresses.lieu, 2).readUInt16LE()) || null,
    sauvage: () => !!base && lire(base + adresses.dresseur, 2).readUInt16LE() === 0,
    sauvegarde: () => {
      const b = trouver();
      return b ? aPartirDe(b + adresses.sauvegarde, lire, ecrire) : null;
    },
    places: () => ({ base }),
  };
}

const poche = (contenu) =>
  Array.from({ length: contenu.length >> 2 }, (_, i) => ({
    id: contenu.readUInt16LE(i * 4),
    n: contenu.readUInt16LE(i * 4 + 2),
  })).filter((x) => x.id && x.id < 1000 && x.n && x.n < 1000);

/* ---- Génération 5 : places fixes dans Noir et Blanc, derrière un pointeur dans Noir 2 et Blanc 2. ---- */
const CINQ = {
  nb: {
    equipe: 0x2349b4,
    combat: 0x269838,
    sac: 0x234784,
    sauvegarde: 0x21bbac,
    badges: 0x23cdb0,
    lieu: 0x2592b2,
    dresseur: 0x2697be,
  },
  nb2: {
    pointeur: 0x24,
    equipe: 0x19728,
    combat: 0x526a8,
    sac: 0x194f8,
    badges: 0x21a24,
    lieu: 0x41b5c,
    dresseur: 0x5262e,
  },
  // Boundless Black 2 : relevé en jeu, dans la version 1.0.9 française.
  bb2: {
    pointeur: 0x24,
    equipe: 0x19728,
    combat: 0x62dd8,
    sac: 0x194f8,
    badges: 0x21a24,
    lieu: 0x19e24,
    dresseur: 0x62d5e,
  },
};

// Blaze Black 2 Redux range sa mémoire comme Noir 2.
CINQ.bz = CINQ.nb2;

const POKE5 = 220;
const CASES = 48 + 64;

function cinq(adresses, lire, ecrire, national = null) {
  // Un hack ajoute des espèces, rangées à sa façon : « national » donne leur vrai numéro.
  const max = national ? 1086 : 650;
  const decoder = (octets) => {
    const clair = dechiffrer(octets, max);
    const vrai = clair && national?.[clair.readUInt16LE(8)];
    if (vrai) clair.writeUInt16LE(vrai, 8);
    return clair;
  };
  let ici = 0;
  const ram = (a) => a >= 0x02000000 && a < 0x02800000;
  const u32 = (a) => lire(a, 4).readUInt32LE(0);
  const liste = (a, combien) => lireDs(lire, a, POKE5, combien, 5, decoder);
  const nombre = (adresse) => {
    const octets = lire(adresse - 8, 8);
    const n = octets.readUInt32LE(4);
    return octets.readUInt32LE(0) === 6 && n >= 1 && n <= 6 ? n : 0;
  };
  const valable = (adresse) => nombre(adresse) && !!decoder(lire(adresse, POKE5));
  const attendue = () => {
    const p = adresses.pointeur ? u32(adresses.pointeur) : 0x02000000;
    return adresses.pointeur && !ram(p) ? 0 : p + adresses.equipe;
  };
  let prochain = 0;
  function trouver() {
    // La place normale d'abord : une copie de l'équipe trouvée ailleurs fausserait tout le reste.
    const adresse = attendue();
    if (adresse && valable(adresse)) return (ici = adresse);
    if (ici && valable(ici)) return ici;
    ici = 0;
    // Autre langue : on cherche « 6 places, tant de Pokémon, puis un Pokémon lisible ». Au plus toutes
    // les cinq secondes.
    if (Date.now() < prochain) return 0;
    prochain = Date.now() + 5000;
    const octets = lire(0x02000000, TAILLE);
    let mieux = 0;
    for (let i = 0; i + 8 + POKE5 < octets.length; i += 4) {
      if (octets.readUInt32LE(i) !== 6) continue;
      const n = octets.readUInt32LE(i + 4);
      if (n < 1 || n > 6 || !decoder(octets.subarray(i + 8, i + 8 + POKE5))) continue;
      const x = 0x02000000 + i + 8;
      if (!mieux || Math.abs(x - adresse) < Math.abs(mieux - adresse)) mieux = x;
    }
    return (ici = mieux);
  }
  const vers = (a) => ici - adresses.equipe + a;
  async function lireCombattant(adresse, donnees) {
    if (!ram(adresse)) return null;
    const octets = lire(adresse, 0x144);
    const u16 = (i) => octets.readUInt16LE(i);
    const pk = octets.readUInt32LE(0);
    const [pokemon] = ram(pk) ? await liste(pk, 1) : [];
    if (!pokemon) return null;
    const combattant = {
      ...enReserve(pokemon, donnees),
      pv: u16(0x10),
      pvMax: u16(0x0e),
      niveau: octets[0x18],
      talent: u16(0x13c),
      forme: octets[0x141],
      boosts: [...octets.subarray(0xfc, 0x103)].map((x) => x - 6),
      attaques: [0, 1, 2, 3]
        .map((i) => ({ id: u16(0x104 + i * 14), pp: octets[0x106 + i * 14], ppMax: octets[0x107 + i * 14] }))
        .filter((x) => x.id),
    };
    return plausible(combattant, max) && combattant.attaques.every((x) => x.pp <= x.ppMax && x.ppMax <= 64)
      ? combattant
      : null;
  }
  return {
    async equipe() {
      // Une copie trouvée ailleurs ne sert que tant que la place normale est vide.
      const normale = ici && attendue();
      const suivie = ici && (ici === normale || !normale || !valable(normale));
      const connue = suivie ? await liste(ici, nombre(ici)) : [];
      if (connue.length) return connue;
      const a = trouver();
      return a ? liste(a, nombre(a)) : [];
    },
    mettreKo: faiseurDeKo(POKE5, decoder, lire, ecrire),
    async combat(equipe, donnees) {
      if (!ici) return null;
      const t = lire(vers(adresses.combat), 0x38);
      const lirePoche = async (o) => {
        const places = Array.from({ length: 6 }, (_, i) => t.readUInt32LE(o + i * 4)).filter(Boolean);
        return (await Promise.all(places.map((a) => lireCombattant(a, donnees)))).filter(Boolean);
      };
      const miens = await lirePoche(0);
      const eux = await lirePoche(0x1c);
      return miens.length ? monter(equipe, miens, eux, miens[0].pid, 0) : null;
    },
    sac() {
      return ici ? poche(lire(vers(adresses.sac), CASES * 4)) : null;
    },
    /** Les Balls sont avec les objets, au début du sac : les soins viennent 502 cases plus loin. */
    balls: () => !!ici && aDesBalls(lire(vers(adresses.sac) - 502 * 4, 310 * 4)),
    badges: () => (ici ? bits(lire(vers(adresses.badges), 1)) : null),
    lieu: () => (ici && lire(vers(adresses.lieu), 2).readUInt16LE()) || null,
    sauvage: () => !!ici && lire(vers(adresses.dresseur), 2).readUInt16LE() === 0,
    sauvegarde: () => (trouver() ? aPartirDe(vers(adresses.sauvegarde), lire, ecrire) : null),
    places: () => ({ equipe: ici, combat: vers(adresses.combat) }),
  };
}

const NATIONAL = { bb2: require("./hacks.json").IMWE.national };

const creer = (famille, lire, ecrire) =>
  generation(famille) === 4
    ? quatre(QUATRE[famille], lire, ecrire)
    : cinq(CINQ[famille], lire, ecrire, NATIONAL[famille]);

module.exports = { ouvrir, creer, dechiffrer, decrire, enReserve, plausible, monter, lireListe };
