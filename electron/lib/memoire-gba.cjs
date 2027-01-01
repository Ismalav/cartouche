// Lit l'équipe, le combat et le sac des jeux GBA. Rien n'y est écrit.
// Places relevées dans Ironmon-Tracker (besteon et ses contributeurs, licence MIT). Celles de la grande
// mémoire ne changent pas entre
// les cartouches occidentales ; dans la petite, tout bouge avec la langue : le jeu y est cherché.
const { ORDRES } = require("./memoire.cjs");
const { enReserve, plausible, monter, lireListe } = require("./memoire-ds.cjs");
const { bits } = require("./badges.cjs");

const TAILLE = 100;
const DEBUT = 0x20;
const BLOC = 12;
const STRUCT = 0x58;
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
    soins: [0x310, 42],
    baies: [0x54c, 43],
  },
};

const vide = (brut) => !brut.readUInt32LE(0) && !brut.readUInt16LE(0x1c);

/**
 * La somme de contrôle ne couvre pas le niveau, les PV et les statistiques : le jeu peut être en train de
 * les changer.
 */
function possible(clair) {
  const u16 = (i) => clair.readUInt16LE(i);
  const niveau = clair[0x54];
  const pvMax = u16(0x58);
  return (
    clair.readUInt32LE(0x50) < 0x1000 && // le statut n'a que douze bits
    niveau > 0 &&
    niveau <= 100 &&
    pvMax > 0 &&
    u16(0x56) <= pvMax &&
    [0x58, 0x5a, 0x5c, 0x5e, 0x60, 0x62].every((i) => u16(i) < 1000)
  );
}

/** Déchiffre un Pokémon de la génération 3. Rend null si l'emplacement est vide ou en cours d'écriture. */
function dechiffrer(brut) {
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
  const espece = clair.readUInt16LE(DEBUT);
  return somme === clair.readUInt16LE(0x1c) && espece > 0 && espece < 440 && possible(clair) ? clair : null;
}

/**
 * Le jeu range les espèces dans son ordre à lui, et ne note du talent que « le premier » ou « le second
 * » : la fiche de la run fait le lien.
 */
function decrire(bloc, donnees) {
  const u16 = (i) => bloc.readUInt16LE(i);
  const pid = bloc.readUInt32LE(0);
  const espece = donnees?.internes?.[u16(DEBUT)] ?? u16(DEBUT);
  const fiche = donnees?.especes[espece];
  const divers = bloc.readUInt32LE(DEBUT + 3 * BLOC + 4);
  const plus = bloc[DEBUT + 8];
  return {
    cle: pid,
    pid,
    espece,
    forme: 0,
    femelle: (pid & 0xff) < (fiche?.g ?? 0) || fiche?.g === 254,
    sansSexe: fiche?.g === 255,
    eclat: u16(0) ^ u16(2) ^ u16(4) ^ u16(6),
    objet: u16(DEBUT + 2),
    exp: bloc.readUInt32LE(DEBUT + 4),
    talent: fiche?.k?.[divers >>> 31] || fiche?.k?.[0] || 0,
    nature: pid % 25,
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
    pv: u16(0x56),
    stats: [0x58, 0x5a, 0x5c, 0x60, 0x62, 0x5e].map(u16),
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
function creer(famille, titre, lire) {
  const japon = titre.endsWith("J");
  const adresses = JEUX[famille];
  const adresse = (a) => (japon && famille === "frlg" && a >= 0x02000000 && a < PETITE ? a - 0xa0 : a);
  let equipeA = adresse(adresses.equipe);
  let euxA = adresse(adresses.eux);
  let nombreA = adresse(adresses.nombre);
  let pointeurA = adresses.pointeur;
  let prochain = 0;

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

  const liste = async (a, nombre, donnees) =>
    (await lireListe(lire, a, TAILLE, nombre, { dechiffrer, vide })).map((clair) => decrire(clair, donnees));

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
    const espece = donnees?.internes?.[u16(0)] ?? u16(0);
    const combattant = {
      pid: octets.readUInt32LE(0x48),
      espece,
      forme: formeAuCombat(espece, [octets[0x21], octets[0x22]], donnees?.especes[espece]),
      pv: u16(0x28),
      pvMax: u16(0x2c),
      objet: u16(0x2e),
      talent: octets[0x20],
      niveau: octets[0x2a],
      // Ordre du jeu : PV, attaque, défense, vitesse, att. spé., déf. spé., précision, esquive.
      boosts: [crans[1], crans[2], crans[4], crans[5], crans[3], crans[6], crans[7]],
      attaques: [0, 1, 2, 3]
        .map((i) => ({ id: u16(0xc + i * 2), pp: octets[0x24 + i], plus: (octets[0x3b] >> (i * 2)) & 3 }))
        .filter((a) => a.id)
        .map(({ id, pp, plus }) => {
          const base = donnees?.attaques[id]?.[6];
          return { id, pp, ppMax: base ? base + Math.floor((base * plus) / 5) : pp };
        }),
    };
    return plausible(combattant) ? combattant : null;
  }

  return {
    equipe,
    async combat(monEquipe, donnees) {
      if (!monEquipe.length) return null;
      const nombre = (await lire(adresse(adresses.actifs), 1))[0];
      if ((nombre !== 2 && nombre !== 4) || (await lire(adresse(adresses.issue), 1))[0]) return null;
      const octets = await lire(adresse(adresses.combattants), STRUCT * nombre);
      const combattants = Array.from({ length: nombre }, (_, i) =>
        terrain(octets.subarray(i * STRUCT, (i + 1) * STRUCT), donnees),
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
        const b = await lire(pointeurs + o, nombre * 4);
        for (let i = 0; i < nombre; i++)
          objets.push({ id: b.readUInt16LE(i * 4), n: b.readUInt16LE(i * 4 + 2) ^ cle });
      }
      return objets.filter((x) => x.id && x.id < 377 && x.n && x.n < 1000);
    },
    async badges() {
      const pointeurs = await partie();
      if (!pointeurs) return null;
      const b = bits(await lire(pointeurs + adresses.badges, 2));
      return famille === "frlg" ? b.slice(0, 8) : b.slice(7, 15);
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
