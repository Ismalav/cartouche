// Lit l'équipe, le combat et le sac des jeux GBA. Seuls y sont écrits les PV d'un Pokémon
// mort pour de bon et les objets d'événement.
// Places relevées dans Ironmon-Tracker (besteon et ses contributeurs, licence MIT). Celles de la grande
// mémoire ne changent pas entre
// les cartouches occidentales ; dans la petite, tout bouge avec la langue : le jeu y est cherché.
const { BOSS } = require("./boss.cjs");
const compact = require("./compact.cjs");
const serre = require("./serre.cjs");
const reduit = require("./reduit.cjs");
const { ORDRES, zero } = require("./memoire.cjs");
const { enReserve, plausible, monter, lireListe } = require("./memoire-ds.cjs");
const { bits } = require("./badges.cjs");

const TAILLE = 100;
const DEBUT = 0x20;
const BLOC = 12;
/** Un combattant en mémoire : sa taille, puis où y trouver chaque chose. */
const TERRAIN = {
  taille: 0x58,
  pid: 0x48,
  pv: 0x28,
  pvMax: 0x2c,
  objet: 0x2e,
  niveau: 0x2a,
  types: 0x21,
  pp: 0x24,
  plus: 0x3b,
};
/** Dans l'équipe. */
const PV = 0x56;
const PETITE = 0x03000000;
const enGrande = (a) => a >= 0x02000000 && a < 0x02040000;

/** « ecart » : entre les deux moitiés de la sauvegarde en mémoire, l'une derrière l'autre. */
const JEUX = {
  rs: {
    nombre: 0x3004350,
    equipe: 0x3004360,
    eux: 0x30045c0,
    combattants: 0x2024a80,
    actifs: 0x2024a68,
    genre: 0x20239f8,
    issue: 0x2024d26,
    partie: 0x2025734,
    badges: 0x1320,
    soins: [0x560, 20],
    baies: [0x740, 46],
  },
  e: {
    nombre: 0x20244e9,
    equipe: 0x20244ec,
    eux: 0x2024744,
    combattants: 0x2024084,
    actifs: 0x202406c,
    genre: 0x2022fec,
    issue: 0x202433a,
    pointeur: 0x3005d8c,
    ecart: 0xfac,
    cle: 0xac,
    badges: 0x137c,
    soins: [0x560, 30],
    baies: [0x790, 46],
  },
  frlg: {
    nombre: 0x2024029,
    equipe: 0x2024284,
    eux: 0x202402c,
    combattants: 0x2023be4,
    actifs: 0x2023bcc,
    genre: 0x2022b4c,
    issue: 0x2023e8a,
    pointeur: 0x3005008,
    ecart: 0xfa4,
    cle: 0xf20,
    badges: 0xfe4,
    premierBadge: 0,
    soins: [0x310, 42],
    baies: [0x54c, 43],
  },
};

const vide = (brut) => !brut.readUInt32LE(0) && !brut.readUInt16LE(0x1c);

/** Le premier numéro après la dernière espèce du jeu d'origine. */
const ESPECES = 440;
/** Le statut tient sur douze bits ; les jeux refaits en ajoutent un pour le gel spécial. */
const STATUT = 0x1000;
const STATUT_RECENT = 0x2000;

/**
 * La somme de contrôle ne couvre pas le niveau, les PV et les statistiques : le jeu peut être en train de
 * les changer.
 */
function possible(clair, statutMax) {
  const u16 = (i) => clair.readUInt16LE(i);
  const niveau = clair[0x54];
  const pvMax = u16(0x58);
  return (
    clair.readUInt32LE(0x50) < statutMax &&
    niveau > 0 &&
    niveau <= 100 &&
    pvMax > 0 &&
    u16(PV) <= pvMax &&
    [0x58, 0x5a, 0x5c, 0x5e, 0x60, 0x62].every((i) => u16(i) < 1000)
  );
}

// Emerald Legacy a une poche de 120 objets : ce qui la suit est 0x168 octets plus loin, et ses badges
// viennent après 96 dresseurs de plus. L'autre moitié a grandi aussi, avec le sac de la Pyramide.
JEUX.el = {
  ...JEUX.e,
  pointeur: 0x3005f6c,
  ecart: 0xfc0,
  badges: 0x14f0,
  soins: [0x560, 120],
  baies: [0x8f8, 46],
};

// Inclement Emerald suit la version « expansion » du code d'Émeraude : talents au-delà de 255, troisième
// type, et huit poches, dont une pour les soins.
JEUX.ie = {
  nombre: 0x2025411,
  equipe: 0x2025414,
  eux: 0x202566c,
  combattants: 0x2024ee0,
  actifs: 0x2024ec0,
  genre: 0x2024e48,
  issue: 0x202520a,
  pointeur: 0x3004b6c,
  ecart: 0xfac,
  cle: 0xac,
  badges: 0x1a04,
  soins: [0xa84, 44],
  baies: [0x97c, 66],
  // Le premier numéro après la dernière espèce et le dernier objet.
  especes: 1214,
  objets: 741,
  recent: true,
  terrain: {
    taille: 0x60,
    pid: 0x4c,
    pv: 0x2a,
    pvMax: 0x2e,
    objet: 0x30,
    niveau: 0x2c,
    types: 0x22,
    pp: 0x25,
    plus: 0x3d,
  },
};

// SoulGold suit une version plus récente de ce code, et range ses Pokémon à sa façon. Les 16 badges sont en
// deux endroits.
JEUX.sg = {
  nombre: 0x2038c1d,
  equipe: 0x2038e68,
  eux: 0x2038c28,
  combattants: 0x2001ecc,
  actifs: 0x2001ab8,
  genre: 0x2001ab4,
  issue: 0x2001b3e,
  pointeur: 0x30040c4,
  // La sauvegarde, puis les boîtes ; le joueur est avant elles.
  ecart: 0xaa40,
  cle: 0xaa40 + 0x3cd4 + 0xb4,
  badges: 0x19ca,
  premierBadge: 3,
  badgesDeKanto: 0x19da,
  premierDeKanto: 1,
  soins: [0x7a0, 65],
  baies: [0xdf4, 70],
  objets: 930,
  recent: true,
  taille: 96,
  pv: 82,
  ouvrir: (brut) => (brut[80] > 0 && brut[80] <= 100 && compact.valable(brut) ? Buffer.from(brut) : null),
  decrire: (bloc, donnees) => decrireSerre(compact.lire(bloc), bloc.subarray(76), donnees),
  terrain: {
    taille: 0x98,
    pid: 0x50,
    pv: 0x2a,
    pvMax: 0x2e,
    objet: 0x30,
    niveau: 0x2c,
    types: 0x22,
    pp: 0x25,
    plus: 0x41,
  },
};

// Wishes of Tomorrow a les mêmes champs serrés, mais chiffrés comme dans Émeraude. Ses badges ne suivent pas
// l'histoire : ce sont les dresseurs battus qui disent où en est la partie.
JEUX.wt = {
  nombre: 0x2031ee9,
  equipe: 0x2032148,
  eux: 0x2031ef0,
  combattants: 0x2000424,
  actifs: 0x20000ba,
  genre: 0x20000b4,
  issue: 0x2000134,
  pointeur: 0x300523c,
  // La sauvegarde, puis les boîtes ; le joueur est après elles.
  ecart: 0x85e0,
  cle: 0xc3dc + 0xac,
  dresseurs: 0x1310,
  soins: [0x560, 30],
  baies: [0x790, 46],
  especes: 1610,
  masque: serre.ESPECE,
  derniere: 1034,
  objets: 956,
  recent: true,
  decrire: (bloc, donnees) => decrireSerre(serre.lire(bloc), bloc.subarray(80), donnees),
  terrain: {
    taille: 0x88,
    pid: 0x4c,
    pv: 0x2a,
    pvMax: 0x2e,
    objet: 0x30,
    niveau: 0x2c,
    types: 0x22,
    pp: 0x25,
    plus: 0x3f,
  },
};

// Radical Red est un Rouge Feu au moteur refait : mêmes places, mais des Pokémon en clair, des attaques et des
// talents à ses propres numéros, et un sac à une place fixe.
JEUX.rr = {
  ...JEUX.frlg,
  cle: 0,
  // Morgane se bat avant Koga, mais son badge vient après.
  ordre: [0, 1, 2, 3, 5, 4, 6, 7],
  sacFixe: true,
  soins: [0x203bb20, 450],
  baies: [0x203c61c, 75],
  especes: reduit.ESPECES,
  derniere: 1026,
  objets: 749,
  recent: true,
  talentCourt: true,
  ouvrir(brut) {
    const niveau = brut[84];
    return niveau > 0 && niveau <= 100 && reduit.valable(reduit.reduire(brut)) ? Buffer.from(brut) : null;
  },
  decrire(bloc, donnees) {
    const lu = reduit.lire(reduit.reduire(bloc));
    const pp = reduit.ppDe(bloc);
    const attaques = lu.attaques.map((a, i) => ({ ...a, pp: pp[i] }));
    return decrireSerre({ ...lu, attaques }, bloc.subarray(80), donnees);
  },
};

/** Déchiffre un Pokémon de la génération 3. Rend null si l'emplacement est vide ou en cours d'écriture. */
function dechiffrer(brut, especes = ESPECES, masque = 0xffff) {
  const pid = brut.readUInt32LE(0);
  const cle = (pid ^ brut.readUInt32LE(4)) >>> 0;
  if (vide(brut)) return null;
  const octets = Buffer.from(brut);
  for (let i = DEBUT; i < DEBUT + 48; i += 4) octets.writeUInt32LE((octets.readUInt32LE(i) ^ cle) >>> 0, i);
  let somme = 0;
  for (let i = DEBUT; i < DEBUT + 48; i += 2) somme = (somme + octets.readUInt16LE(i)) & 0xffff;
  const clair = Buffer.from(octets);
  const ordre = ORDRES[pid % 24];
  for (let i = 0; i < 4; i++)
    octets.copy(clair, DEBUT + i * BLOC, DEBUT + ordre[i] * BLOC, DEBUT + (Number(ordre[i]) + 1) * BLOC);
  const espece = clair.readUInt16LE(DEBUT) & masque;
  const bon = espece > 0 && espece < especes && possible(clair, especes > ESPECES ? STATUT_RECENT : STATUT);
  return somme === clair.readUInt16LE(0x1c) && bon ? clair : null;
}

/** Une forme porte le nom « espèce-forme » dans la fiche. */
function especeDe(numero, donnees) {
  const [espece, forme = 0] = String(donnees?.internes?.[numero] ?? numero)
    .split("-")
    .map(Number);
  return { espece, forme };
}

/**
 * Le jeu range les espèces dans son ordre à lui, et ne note du talent que « le premier » ou « le second
 * » : la fiche de la run fait le lien. « recent » : ce jeu note trois talents, et la nature à part.
 */
function decrire(bloc, donnees, recent = false) {
  const u16 = (i) => bloc.readUInt16LE(i);
  const pid = bloc.readUInt32LE(0);
  const { espece, forme } = especeDe(u16(DEBUT), donnees);
  const fiche = donnees?.especes[forme ? `${espece}-${forme}` : espece];
  const divers = bloc.readUInt32LE(DEBUT + 3 * BLOC + 4);
  const plus = bloc[DEBUT + 8];
  const talent = recent ? (bloc[DEBUT + 3 * BLOC + 8] >> 5) & 3 : divers >>> 31;
  return {
    cle: pid,
    pid,
    espece,
    forme,
    femelle: (pid & 0xff) < (fiche?.g ?? 0) || fiche?.g === 254,
    sansSexe: fiche?.g === 255,
    eclat: u16(0) ^ u16(2) ^ u16(4) ^ u16(6),
    objet: u16(DEBUT + 2),
    exp: bloc.readUInt32LE(DEBUT + 4),
    talent: fiche?.k?.[talent] || fiche?.k?.[0] || 0,
    nature: recent ? (u16(DEBUT + 3 * BLOC + 2) >> 10) & 31 : pid % 25,
    zone: bloc[DEBUT + 3 * BLOC + 1],
    oeuf: !!((divers >>> 30) & 1),
    attaques: [0, 1, 2, 3]
      .map((i) => ({
        id: u16(DEBUT + BLOC + i * 2),
        pp: bloc[DEBUT + BLOC + 8 + i],
        plus: (plus >> (i * 2)) & 3,
      }))
      .filter((a) => a.id),
    etat: bloc.readUInt32LE(0x50),
    niveau: bloc[0x54],
    pv: u16(PV),
    stats: [0x58, 0x5a, 0x5c, 0x60, 0x62, 0x5e].map(u16),
  };
}

/** Un jeu au moteur refait a ses propres numéros ; la fiche de la run donne ceux qu'elle emploie. */
const traduire = (numeros, id) => (numeros ? (numeros[id] ?? 0) : id);

/** « lu » : ses champs serrés. « suite » : ce que le jeu ajoute à un Pokémon de l'équipe. */
function decrireSerre(lu, suite, donnees) {
  const u16 = (i) => suite.readUInt16LE(i);
  const { espece, forme } = especeDe(lu.espece, donnees);
  const fiche = donnees?.especes[forme ? `${espece}-${forme}` : espece];
  return {
    cle: lu.pid,
    pid: lu.pid,
    espece,
    forme,
    femelle: (lu.pid & 0xff) < (fiche?.g ?? 0) || fiche?.g === 254,
    sansSexe: fiche?.g === 255,
    eclat: lu.eclat,
    objet: lu.objet,
    exp: lu.experience,
    talent: lu.talentDonne || fiche?.k?.[lu.talent] || fiche?.k?.[0] || 0,
    nature: lu.nature,
    zone: lu.zone,
    oeuf: lu.oeuf,
    attaques: lu.attaques
      .map((a) => ({ ...a, id: traduire(donnees?.attaquesDuJeu, a.id) }))
      .filter((a) => a.id),
    etat: suite.readUInt32LE(0),
    niveau: suite[4],
    pv: u16(6),
    stats: [8, 10, 12, 16, 18, 14].map(u16),
  };
}

const MORPHEO = 351;
/** Les formes de Morphéo, rangées par numéro de type du jeu. */
const FORMES_DE_MORPHEO = {
  10: { forme: 1, type: "FIRE" },
  11: { forme: 2, type: "WATER" },
  15: { forme: 3, type: "ICE" },
};

/** Le jeu ne note pas la forme de Morphéo près de lui, mais il lui donne le type de cette forme. */
function formeAuCombat(espece, [premier, second], fiche) {
  if (espece !== MORPHEO || premier !== second) return 0;
  const prise = FORMES_DE_MORPHEO[premier];
  const typeDeNaissance = fiche?.t.length === 1 && fiche.t[0] === prise?.type;
  return prise && !typeDeNaissance ? prise.forme : 0;
}

const MORCEAU = 4096;

/**
 * « lire » rend une promesse. « titre » : le code de la cartouche, dont la dernière lettre est la
 * langue.
 */
function creer(famille, titre, lire, ecrire) {
  const japon = titre.endsWith("J");
  const adresses = JEUX[famille];
  const adresse = (a) => (japon && famille === "frlg" && a >= 0x02000000 && a < PETITE ? a - 0xa0 : a);
  let equipeA = adresse(adresses.equipe);
  let euxA = adresse(adresses.eux);
  let nombreA = adresse(adresses.nombre);
  let pointeurA = adresses.pointeur;
  let prochain = 0;
  const place = adresses.terrain ?? TERRAIN;
  const taille = adresses.taille ?? TAILLE;

  /**
   * Cherche dans la petite mémoire, par morceaux pour ne jamais ralentir le jeu. Au plus toutes les cinq
   * secondes.
   */
  async function chercher(recouvrement, bon) {
    if (Date.now() < prochain) return 0;
    prochain = Date.now() + 5000;
    for (let debut = PETITE; debut < PETITE + 0x8000; debut += MORCEAU) {
      const b = await lire(debut, Math.min(MORCEAU + recouvrement, PETITE + 0x8000 - debut));
      for (let i = 0; i < MORCEAU && i + recouvrement <= b.length; i += 4) if (bon(b, i)) return debut + i;
    }
    return 0;
  }

  const paire = (octets, i) => {
    const p = octets.readUInt32LE(i);
    return enGrande(p) && p - octets.readUInt32LE(i + 4) === adresses.ecart;
  };

  /**
   * Le début de la sauvegarde en mémoire, ou 0 tant qu'aucune partie n'est chargée. Le jeu la déplace
   * souvent : à relire à chaque fois.
   */
  async function partie() {
    if (adresses.partie) return adresses.partie;
    let octets = await lire(pointeurA, 8);
    if (!paire(octets, 0)) {
      const trouvee = await chercher(8, paire);
      if (!trouvee) return 0;
      pointeurA = trouvee;
      octets = await lire(trouvee, 8);
    }
    return octets.readUInt32LE(0);
  }

  const format = {
    dechiffrer: (brut) => (adresses.ouvrir ?? dechiffrer)(brut, adresses.especes, adresses.masque),
    vide,
  };
  const liste = async (a, nombre, donnees) =>
    (await lireListe(lire, a, taille, nombre, format)).map((clair, i) => ({
      ...(adresses.decrire ?? decrire)(clair, donnees, adresses.recent),
      adresse: a + i * taille,
    }));

  async function equipe(donnees) {
    const n = (await lire(nombreA, 1))[0];
    const l = n >= 1 && n <= 6 ? await liste(equipeA, n, donnees) : [];
    if (l.length || famille !== "rs" || /[EP]$/.test(titre)) return l;
    // Rubis et Saphir gardent l'équipe dans la petite mémoire : 16 octets avant elle, le nombre de Pokémon.
    const trouvee = await chercher(
      16 + TAILLE,
      (b, i) => b[i] >= 1 && b[i] <= 6 && !!dechiffrer(b.subarray(i + 16, i + 16 + TAILLE)),
    );
    if (!trouvee) return [];
    nombreA = trouvee;
    equipeA = trouvee + 16;
    euxA = equipeA + 6 * TAILLE;
    return liste(equipeA, (await lire(nombreA, 1))[0], donnees);
  }

  function terrain(octets, donnees) {
    const u16 = (i) => octets.readUInt16LE(i);
    const crans = [...octets.subarray(0x18, 0x20)].map((x) => x - 6);
    const { espece, forme } = especeDe(u16(0), donnees);
    const combattant = {
      pid: octets.readUInt32LE(place.pid),
      espece,
      // Les jeux récents changent l'espèce elle-même, Morphéo compris.
      forme: adresses.recent
        ? forme
        : formeAuCombat(espece, [...octets.subarray(place.types, place.types + 2)], donnees?.especes[espece]),
      pv: u16(place.pv),
      pvMax: u16(place.pvMax),
      objet: u16(place.objet),
      talent: traduire(
        donnees?.talentsDuJeu,
        adresses.recent && !adresses.talentCourt ? u16(0x20) : octets[0x20],
      ),
      niveau: octets[place.niveau],
      // Ordre du jeu : PV, attaque, défense, vitesse, att. spé., déf. spé., précision, esquive.
      boosts: [crans[1], crans[2], crans[4], crans[5], crans[3], crans[6], crans[7]],
      attaques: [0, 1, 2, 3]
        .map((i) => ({
          id: traduire(donnees?.attaquesDuJeu, u16(0xc + i * 2)),
          pp: octets[place.pp + i],
          plus: (octets[place.plus] >> (i * 2)) & 3,
        }))
        .filter((a) => a.id)
        .map(({ id, pp, plus }) => {
          const base = donnees?.attaques[id]?.[6];
          return { id, pp, ppMax: base ? base + Math.floor((base * plus) / 5) : pp };
        }),
    };
    return plausible(combattant, adresses.recent ? (adresses.derniere ?? 1025) + 1 : 650) ? combattant : null;
  }

  async function mettreKo({ adresse: ou, pid }) {
    const brut = await lire(ou, taille);
    const clair = (adresses.ouvrir ?? dechiffrer)(brut, adresses.especes, adresses.masque);
    const pv = adresses.pv ?? PV;
    if (clair?.readUInt32LE(0) === pid)
      await ecrire(ou + pv, zero(brut.readUInt16LE(pv), clair.readUInt16LE(pv)));
  }

  return {
    equipe,
    mettreKo,
    async combat(monEquipe, donnees) {
      if (!monEquipe.length) return null;
      const nombre = (await lire(adresse(adresses.actifs), 1))[0];
      if ((nombre !== 2 && nombre !== 4) || (await lire(adresse(adresses.issue), 1))[0]) return null;
      const octets = await lire(adresse(adresses.combattants), place.taille * nombre);
      const combattants = Array.from({ length: nombre }, (_, i) =>
        terrain(octets.subarray(i * place.taille, (i + 1) * place.taille), donnees),
      );
      // Places paires : le joueur, puis son second. Impaires : en face. En duo, on suit celui qui tient
      // encore debout.
      const devant = (i) => (combattants[i]?.pv || !combattants[i + 2] ? combattants[i] : combattants[i + 2]);
      const moi = devant(0);
      const eux = devant(1);
      if (!moi || !eux) return null;
      const miens = monEquipe.map((p) => enReserve(p, donnees));
      const autres = await liste(euxA, 6, donnees);
      const equipeAdverse = autres.map((p) => enReserve(p, donnees));
      for (const x of combattants) {
        if (!x) continue;
        const { objet: _, ...sur } = x;
        for (const camp of [miens, equipeAdverse]) {
          const i = camp.findIndex((p) => p.pid === x.pid);
          if (i >= 0) camp[i] = { ...camp[i], ...sur };
        }
      }
      return monter(
        monEquipe,
        miens,
        equipeAdverse,
        moi.pid,
        equipeAdverse.findIndex((p) => p.pid === eux.pid),
      );
    },
    async sac() {
      const pointeurs = await partie();
      if (!pointeurs) return null;
      const cle = adresses.cle
        ? (await lire(pointeurs - adresses.ecart + adresses.cle, 4)).readUInt16LE(0)
        : 0;
      const objets = [];
      for (const [o, nombre] of [adresses.soins, adresses.baies]) {
        const b = await lire(adresses.sacFixe ? o : pointeurs + o, nombre * 4);
        for (let i = 0; i < nombre; i++)
          objets.push({ id: b.readUInt16LE(i * 4), n: b.readUInt16LE(i * 4 + 2) ^ cle });
      }
      return objets.filter((x) => x.id && x.id < (adresses.objets ?? 377) && x.n && x.n < 1000);
    },
    /** Pour y mettre un objet. Les nombres du sac sont chiffrés avec « cle ». */
    async sauvegarde() {
      const debut = await partie();
      if (!debut) return null;
      return {
        cle: adresses.cle ? (await lire(debut - adresses.ecart + adresses.cle, 4)).readUInt16LE(0) : 0,
        lire: (ou, longueur) => lire(debut + ou, longueur),
        ecrire: (ou, octets) => ecrire(debut + ou, octets),
      };
    },
    async badges() {
      const pointeurs = await partie();
      if (!pointeurs) return null;
      if (adresses.dresseurs) {
        const battus = bits(await lire(pointeurs + adresses.dresseurs, 112));
        // Le dernier combat n'est pas un badge : il finit le jeu.
        return BOSS[famille].slice(0, -1).map(({ qui }) => qui.some((n) => battus[n]));
      }
      const huit = async (a, premier) => bits(await lire(pointeurs + a, 2)).slice(premier, premier + 8);
      const pris = await huit(adresses.badges, adresses.premierBadge ?? 7);
      if (adresses.ordre) return adresses.ordre.map((i) => pris[i]);
      return adresses.badgesDeKanto
        ? [...pris, ...(await huit(adresses.badgesDeKanto, adresses.premierDeKanto))]
        : pris;
    },
    /** Le groupe de cartes, puis la carte dans ce groupe. */
    async lieu() {
      const pointeurs = await partie();
      if (!pointeurs) return null;
      const b = await lire(pointeurs + 4, 2);
      return b[0] * 256 + b[1];
    },
    sauvage: async () => !((await lire(adresse(adresses.genre), 1))[0] & 8),
  };
}

module.exports = { creer, dechiffrer, decrire, formeAuCombat, JEUX };
