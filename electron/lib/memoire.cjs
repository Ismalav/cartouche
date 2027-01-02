// Lit l'équipe du joueur et le combat en cours dans la mémoire du jeu. Seuls les PV d'un Pokémon mort pour
// de bon y sont écrits.
// Adresses : contrôlées en jeu, et recoupées avec Citra-Tracker-v2 (kcblack42), qui lit les mêmes jeux.
const rpc = require("./rpc.cjs");
const PLACE = 484;
const BLOC = 56;
const DEBUT = 8;
const FIN = DEBUT + 4 * BLOC;
const TAILLE_POKEMON = 232;
const COMPLET = 260;
const PV = 0xf0;

/** Ordre des quatre blocs selon la clé du Pokémon : place de A, B, C et D dans les données mélangées. */
const ORDRES = [
  "0123",
  "0132",
  "0213",
  "0312",
  "0231",
  "0321",
  "1023",
  "1032",
  "2013",
  "3012",
  "2031",
  "3021",
  "1203",
  "1302",
  "2103",
  "3102",
  "2301",
  "3201",
  "1230",
  "1320",
  "2130",
  "3120",
  "2310",
  "3210",
];

function chiffre(octets, debut, fin, graine) {
  let etat = graine;
  for (let i = debut; i + 1 < fin; i += 2) {
    etat = (Math.imul(etat, 0x41c64e6d) + 0x6073) >>> 0;
    octets.writeUInt16LE(octets.readUInt16LE(i) ^ (etat >>> 16), i);
  }
}

/**
 * Déchiffre un Pokémon (format des générations 6 et 7). Rend null si l'emplacement est vide ou en cours
 * d'écriture.
 */
function dechiffrer(brut) {
  const cle = brut.readUInt32LE(0);
  if (!cle && !brut.readUInt16LE(DEBUT)) return null;
  const octets = Buffer.from(brut);
  const clair = Buffer.from(brut);
  chiffre(octets, DEBUT, FIN, cle);
  if (octets.length > TAILLE_POKEMON) chiffre(octets, TAILLE_POKEMON, octets.length, cle);
  const ordre = ORDRES[((cle >>> 13) & 31) % 24];
  octets.copy(clair, TAILLE_POKEMON, TAILLE_POKEMON);
  for (let i = 0; i < 4; i++)
    octets.copy(clair, DEBUT + i * BLOC, DEBUT + ordre[i] * BLOC, DEBUT + (Number(ordre[i]) + 1) * BLOC);
  let somme = 0;
  for (let i = DEBUT; i < FIN; i += 2) somme = (somme + clair.readUInt16LE(i)) & 0xffff;
  const espece = clair.readUInt16LE(8);
  return somme === clair.readUInt16LE(6) && espece > 0 && espece <= 807 ? clair : null;
}

function decrire(bloc) {
  const u16 = (i) => bloc.readUInt16LE(i);
  const genes = bloc.readUInt32LE(0x74);
  const complet = bloc.length >= COMPLET;
  return {
    cle: bloc.readUInt32LE(0),
    pid: bloc.readUInt32LE(0x18),
    espece: u16(8),
    forme: bloc[0x1d] >> 3,
    femelle: ((bloc[0x1d] >> 1) & 3) === 1,
    sansSexe: ((bloc[0x1d] >> 1) & 3) === 2,
    // Ce nombre décide du shiny : le Pokémon l'est sous une limite, que « Taux de shiny » déplace.
    eclat: u16(0x0c) ^ u16(0x0e) ^ u16(0x18) ^ u16(0x1a),
    objet: u16(0x0a),
    exp: bloc.readUInt32LE(0x10),
    talent: bloc[0x14],
    nature: bloc[0x1c],
    zone: u16(0xda),
    oeuf: !!((genes >>> 30) & 1),
    genes: (genes & 0x3fffffff) >>> 0,
    attaques: [0, 1, 2, 3]
      .map((i) => ({ id: u16(0x5a + i * 2), pp: bloc[0x62 + i], plus: bloc[0x66 + i] }))
      .filter((a) => a.id),
    ...(complet
      ? {
          etat: bloc.readUInt32LE(0xe8),
          niveau: bloc[0xec],
          pv: u16(PV),
          stats: [0xf2, 0xf4, 0xf6, 0xfa, 0xfc, 0xf8].map(u16),
        }
      : {}),
  };
}

/**
 * « equipe » : premier emplacement. Combat, génération 7 : une seule liste, les adversaires à partir de
 * la place 12. Génération 6 : une liste par sorte de combat, les adversaires juste après l'équipe.
 */
const SIX = { pas: 580, tout: 24, stats: 0xea, boosts: 0xf8, attaques: 0x10a, talent: 0x142, forme: 0x147 };
const SEPT = {
  pas: 0x330,
  tout: 18,
  stats: 0x1ce,
  boosts: 0x1de,
  attaques: 0x1f0,
  talent: 0x228,
  forme: 0x22d,
  rang: 12,
};

/**
 * « lieu » : le numéro de la carte où se trouve le joueur. En génération 7, il est suivi de la position
 * du personnage.
 */
const JEUX = {
  xy: {
    lieu: 0x8c67180,
    equipe: 0x8ce1ce8,
    combat: { ...SIX, listes: [0x8203ed4, 0x82059e4] },
  },
  oras: { lieu: 0x8c6a894, equipe: 0x8cf727c, combat: { ...SIX, listes: [0x8204200, 0x8205d10] } },
  sm: { lieu: 0x3417e73e, equipe: 0x34195e10, combat: { ...SEPT, listes: [0x3000975c] } },
  usum: { lieu: 0x33f6d74a, equipe: 0x33f7fa44, combat: { ...SEPT, listes: [0x3000975c] } },
};

// En mémoire, 112 octets propres au jeu séparent le Pokémon de ses statistiques d'équipe.
const STATS = TAILLE_POKEMON + 112;

const extraire = (octets, i) =>
  dechiffrer(
    Buffer.concat([
      octets.subarray(i * PLACE, i * PLACE + TAILLE_POKEMON),
      octets.subarray(i * PLACE + STATS, i * PLACE + STATS + COMPLET - TAILLE_POKEMON),
    ]),
  );

async function equipe(famille) {
  const octets = await rpc.lireMemoire(JEUX[famille].equipe, PLACE * 6);
  return [0, 1, 2, 3, 4, 5].flatMap((i) => {
    const clair = extraire(octets, i);
    return clair ? [{ ...decrire(clair), adresse: JEUX[famille].equipe + i * PLACE }] : [];
  });
}

/**
 * Les deux octets à écrire pour mettre des PV à zéro. Les jeux chiffrent par « ou exclusif » : retirer la
 * valeur claire des octets chiffrés donne un zéro chiffré.
 */
function zero(brut, clair) {
  const octets = Buffer.alloc(2);
  octets.writeUInt16LE(brut ^ clair);
  return octets;
}

async function mettreKo({ adresse, pid }) {
  const brut = await rpc.lireMemoire(adresse, PLACE);
  const clair = extraire(brut, 0);
  if (!clair || decrire(clair).pid !== pid) return;
  const place = STATS + PV - TAILLE_POKEMON;
  await rpc.ecrireMemoire(adresse + place, zero(brut.readUInt16LE(place), clair.readUInt16LE(PV)));
}

/**
 * Un Pokémon au combat, ou null si la place est vide. Après un combat, le jeu réutilise cette mémoire :
 * tout ce qui est invraisemblable est écarté.
 */
function combattant(b, i, format) {
  const bloc = b.subarray(i * format.pas, (i + 1) * format.pas);
  const u16 = (o) => bloc.readUInt16LE(o);
  const pvMax = u16(2);
  const pvLus = u16(4);
  const niveau = bloc[12];
  const boosts = [...bloc.subarray(format.boosts, format.boosts + 7)];
  if (
    !u16(0) ||
    u16(0) > 807 ||
    !pvMax ||
    pvMax > 999 ||
    pvLus > pvMax ||
    !niveau ||
    niveau > 100 ||
    boosts.some((x) => x > 12)
  )
    return null;
  const attaques = [0, 1, 2, 3]
    .map((k) => {
      const o = format.attaques + k * 14;
      return { id: u16(o), pp: bloc[o + 2], ppMax: bloc[o + 3] };
    })
    .filter((a) => a.id);
  if (!attaques.length || attaques.some((a) => a.id > 728 || a.pp > a.ppMax || a.ppMax > 64)) return null;
  // Ordre du jeu : attaque, défense, att. spé., déf. spé., vitesse, précision, esquive. 0 = neutre.
  return {
    espece: u16(0),
    // Une Méga-Évolution change la forme, le talent et les statistiques, seulement pendant le combat.
    forme: bloc[format.forme],
    pv: pvLus,
    pvMax,
    stats: [pvMax, ...[0, 2, 4, 6, 8].map((o) => u16(format.stats + o))],
    objet: u16(6),
    talent: u16(format.talent),
    niveau,
    boosts: boosts.map((x) => x - 6),
    attaques,
  };
}

/**
 * Trie les places lues : les miennes suivent l'ordre de l'équipe, puis viennent les adversaires. null si
 * aucun combat n'est en cours.
 */
function trier(b, format, miens) {
  const places = Array.from({ length: Math.floor(b.length / format.pas) }, (_, i) =>
    combattant(b, i, format),
  );
  const taille = miens.length;
  if (!taille || !miens.every((p, i) => places[i] && places[i].espece === p.espece)) return null;
  // En génération 6, une seconde copie de la liste suit la première : mon premier Pokémon en marque le
  // début.
  const premier = (x) =>
    !format.rang &&
    x.espece === places[0].espece &&
    x.pvMax === places[0].pvMax &&
    x.attaques.every((a, i) => a.id === places[0].attaques[i]?.id);
  const debut = format.rang ?? taille;
  const eux = [];
  for (let i = debut; i < places.length && eux.length < 6 && places[i] && !premier(places[i]); i++)
    eux.push(places[i]);
  return eux.length ? { moi: places.slice(0, taille), eux } : null;
}

/**
 * Génération 7 : le jeu réserve cette place pour les données du dresseur adverse, et la marque de ces
 * deux lettres.
 */
const DRESSEUR = 0x30034cb8;
const contreDresseur = async () => (await rpc.lireMemoire(DRESSEUR, 4)).toString("latin1", 0, 2) === "DU";

/** La carte où se trouve le joueur, ou null si le jeu ne la donne pas à cet instant. */
async function lieu(famille) {
  const octets = await rpc.lireMemoire(JEUX[famille].lieu, 14);
  if (!JEUX[famille].combat.rang) return octets.readUInt16LE();
  // Pendant un combat, Soleil et Lune réutilisent cette mémoire : la position n'a alors plus de sens.
  const place = [octets.readFloatLE(2), octets.readFloatLE(10)];
  return place.every((x) => x > 1 && x < 1e6) ? octets.readUInt16LE() : null;
}

async function combat(famille, miens) {
  const format = JEUX[famille].combat;
  if (!format || !miens.length) return null;
  for (const [i, a] of format.listes.entries()) {
    const trouves = trier(
      await rpc.lireMemoire(a, format.pas * (format.rang ? format.tout : miens.length + 6)),
      format,
      miens,
    );
    // Génération 6 : les combats sauvages ont leur propre liste, la première.
    if (trouves) return { ...trouves, sauvage: format.rang ? !(await contreDresseur()) : i === 0 };
  }
  return null;
}

module.exports = {
  ORDRES,
  chiffre,
  combat,
  lieu,
  trier,
  JEUX,
  dechiffrer,
  decrire,
  extraire,
  equipe,
  mettreKo,
  zero,
};
