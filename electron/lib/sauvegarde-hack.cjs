// Les Pokémon dans la sauvegarde d'un hack de Noir 2. PKHeX ne la reconnaît pas : elle est deux fois plus
// longue, a seize boîtes de plus, et des Pokémon qu'il ne connaît pas. Relevé sur Boundless Black 2 1.0.9.
const crypto = require("crypto");
const HACKS = require("./hacks.json");
const { NATURES } = require("./objets.cjs");

const PAR_CLE = Object.fromEntries(Object.values(HACKS).map((hack) => [hack.cle, hack]));

const TAILLE = 0x100000;
/** Le jeu écrit tout deux fois. */
const COPIE = 0xc5000;
const EQUIPE = { debut: 0x18e00 };
const DRESSEUR = { debut: 0x19400 };
const NOMS = { debut: 0, taille: 0x3e0, bloc: 0 };
const NOMS_EN_PLUS = { debut: 0x35f00, taille: 0x290, bloc: 89 };
/** La somme de chaque bloc, puis de quoi reconnaître la sauvegarde, puis la somme du tout. */
const COMPTEUR = 0x362b4;
const TABLE = { debut: 0x36200, taille: 0xb4, magie: 0x362bc, somme: 0x362c2 };
const MAGIE = 0x31053527;

const BOITES = 40;
const BOITES_D_ORIGINE = 24;
const PLACES = 30;
const POKEMON = 136;
const POKEMON_EQUIPE = 220;
const NOM_DE_BOITE = 0x28;

const boiteDe = (n) => ({
  debut: n < BOITES_D_ORIGINE ? 0x400 + n * 0x1000 : 0x25f00 + (n - BOITES_D_ORIGINE) * 0x1000,
  taille: 0xff0,
  bloc: n < BOITES_D_ORIGINE ? 1 + n : 73 + n - BOITES_D_ORIGINE,
});
/** Début et taille de chaque bloc, dans l'ordre du jeu. Ceux du milieu sont ceux de Noir 2. */
const BLOCS = [
  NOMS,
  ...Array.from({ length: BOITES_D_ORIGINE }, (_, n) => boiteDe(n)),
  ...`18400:9ec 18e00:534 19400:b0 19500:a8 19600:1338 1aa00:7c4 1b200:d54 1c000:94 1c100:658 1c800:a94 1d300:1ac 1d500:3ec 1d900:5c 1da00:1e0 1dc00:a8 1dd00:460 1e200:1400 1f700:2a4 1fa00:e0 1fb00:34c 1ff00:4e0 20400:f8 20500:2fc 20800:94 20900:35c 20d00:1d4 20f00:1e0 21100:f0 21200:1b4 21400:4dc 21900:34 21a00:3c 21b00:1ac 21d00:b90 22900:ac 22a00:850 23300:284 23600:10 23700:a8 23800:16c 23a00:80 23b00:fc 23c00:16a8 25300:498 25800:60 25900:fc 25a00:3e4 25e00:f0`
    .split(/\s+/)
    .map((bloc) => bloc.split(":").map((x) => parseInt(x, 16)))
    .map(([debut, taille], i) => ({ debut, taille, bloc: BOITES_D_ORIGINE + 1 + i })),
  ...Array.from({ length: BOITES - BOITES_D_ORIGINE }, (_, n) => boiteDe(BOITES_D_ORIGINE + n)),
  NOMS_EN_PLUS,
];

/**
 * Le Pokédex étendu du hack, rangé à part, une sauvegarde sur deux dans chaque place. Il porte l'empreinte
 * de la sauvegarde qui va avec : si elle ne correspond plus, le jeu déclare tout corrompu et efface.
 */
const POKEDEX = { places: [0x80000, 0xa0000], marque: "B2DEXEXT", entete: 0x80, lien: 0x34, sceau: 0x54 };
const ETIQUETTE = "B2DEX-native-v2\0";

/** CRC-16 CCITT. */
function somme(octets) {
  let crc = 0xffff;
  for (const octet of octets) {
    crc ^= octet << 8;
    for (let i = 0; i < 8; i++) crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff;
  }
  return crc;
}

/* ---- Un Pokémon : quatre morceaux mélangés selon son pid, chiffrés par sa somme ---- */

const DEBUT = 8;
const MORCEAU = 32;
const ORDRES =
  "0123 0132 0213 0312 0231 0321 1023 1032 2013 3012 2031 3021 1203 1302 2103 3102 2301 3201 1230 1320 2130 3120 2310 3210"
    .split(" ")
    .map((ordre) => [...ordre].map(Number));

function chiffrer(octets, cle, debut = DEBUT, fin = POKEMON) {
  let x = cle;
  for (let i = debut; i < fin; i += 2) {
    x = (Math.imul(x, 0x41c64e6d) + 0x6073) >>> 0;
    octets.writeUInt16LE(octets.readUInt16LE(i) ^ (x >>> 16), i);
  }
}

function sommeDe(clair) {
  let total = 0;
  for (let i = DEBUT; i < POKEMON; i += 2) total = (total + clair.readUInt16LE(i)) & 0xffff;
  return total;
}

const ordreDe = (octets) => ORDRES[((octets.readUInt32LE(0) >>> 13) & 31) % 24];

/** Les octets en clair, ou null si la place est vide ou abîmée. */
function ouvrir(brut) {
  const octets = Buffer.from(brut.subarray(0, POKEMON));
  chiffrer(octets, octets.readUInt16LE(6));
  const clair = Buffer.from(octets);
  ordreDe(octets).forEach((ou, i) =>
    octets.copy(clair, DEBUT + i * MORCEAU, DEBUT + ou * MORCEAU, DEBUT + (ou + 1) * MORCEAU),
  );
  return sommeDe(clair) === clair.readUInt16LE(6) && clair.readUInt16LE(8) ? clair : null;
}

function fermer(clair) {
  const octets = Buffer.from(clair);
  octets.writeUInt16LE(sommeDe(clair), 6);
  ordreDe(clair).forEach((ou, i) =>
    clair.copy(octets, DEBUT + ou * MORCEAU, DEBUT + i * MORCEAU, DEBUT + (i + 1) * MORCEAU),
  );
  chiffrer(octets, octets.readUInt16LE(6));
  return octets;
}

/** Une place libre a la somme et l'espèce à zéro. Une place abîmée n'est pas libre : on n'écrit pas dessus. */
function estLibre(brut) {
  const octets = Buffer.from(brut.subarray(0, POKEMON));
  chiffrer(octets, octets.readUInt16LE(6));
  return octets.subarray(DEBUT).every((x) => !x) || brut.subarray(0, POKEMON).every((x) => !x);
}

/* ---- Les niveaux ---- */

/** Points au niveau n, par courbe : moyenne, erratique, fluctuante, mi-lente, rapide, lente, puis celles d'un hack. */
const COURBES = [
  (n) => n ** 3,
  (n) =>
    n <= 50
      ? (n ** 3 * (100 - n)) / 50
      : n <= 68
        ? (n ** 3 * (150 - n)) / 100
        : n <= 98
          ? (n ** 3 * Math.floor((1911 - 10 * n) / 3)) / 500
          : (n ** 3 * (160 - n)) / 100,
  (n) => (n ** 3 * (n <= 15 ? Math.floor((n + 1) / 3) + 24 : n <= 36 ? n + 14 : Math.floor(n / 2) + 32)) / 50,
  (n) => (6 * n ** 3) / 5 - 15 * n ** 2 + 100 * n - 140,
  (n) => (4 * n ** 3) / 5,
  (n) => (5 * n ** 3) / 4,
  // Les trois du milieu, arrondies comme dans Radical Red.
  (n) => (n > 68 && n <= 98 ? (n ** 3 * (1911 - 10 * n)) / 1500 : COURBES[1](n)),
  (n) => COURBES[2](n) - ([5, 37, 45, 85].includes(n) ? 1 : 0),
  (n) => COURBES[3](n) - (n % 10 === 5 ? 1 : 0),
];
const points = (courbe, niveau) => (niveau <= 1 ? 0 : Math.floor(COURBES[courbe](niveau)));

function niveauDe(courbe, experience) {
  let niveau = 1;
  while (niveau < 100 && points(courbe, niveau + 1) <= experience) niveau++;
  return niveau;
}

const courbeDe = (hack, espece) => Number(hack.courbes[espece - 1]);

/* ---- La sauvegarde ---- */

/** L'empreinte de toute la sauvegarde principale, comme le jeu la calcule. */
function empreinte(octets) {
  const hachage = crypto.createHash("sha256").update(ETIQUETTE, "latin1");
  for (const { debut, taille, bloc } of BLOCS) {
    const entete = Buffer.alloc(8);
    entete.writeUInt32LE(bloc, 0);
    entete.writeUInt32LE(taille, 4);
    hachage.update(entete).update(octets.subarray(debut, debut + taille));
  }
  return hachage.update(octets.subarray(TABLE.debut, TABLE.somme + 2)).digest();
}

/** L'empreinte du Pokédex étendu lui-même, sa propre place à zéro. */
function sceau(octets, place) {
  const taille = POKEDEX.entete + octets.readUInt32LE(place + 0x0c);
  const bloc = Buffer.from(octets.subarray(place, place + taille));
  bloc.fill(0, POKEDEX.sceau, POKEDEX.sceau + 32);
  return crypto.createHash("sha256").update(bloc).digest();
}

/** La place du Pokédex étendu qui va avec cette sauvegarde, ou undefined. */
function pokedexLie(octets) {
  const attendue = empreinte(octets);
  return POKEDEX.places.find(
    (place) =>
      octets.toString("latin1", place, place + 8) === POKEDEX.marque &&
      octets.readUInt32LE(place + 0x0c) < 0x10000 &&
      octets.readUInt32LE(place + 0x14) === octets.readUInt32LE(COMPTEUR) &&
      attendue.equals(octets.subarray(place + POKEDEX.lien, place + POKEDEX.lien + 32)) &&
      sceau(octets, place).equals(octets.subarray(place + POKEDEX.sceau, place + POKEDEX.sceau + 32)),
  );
}

function relier(octets, place) {
  empreinte(octets).copy(octets, place + POKEDEX.lien);
  sceau(octets, place).copy(octets, place + POKEDEX.sceau);
}

function copieValable(octets, copie) {
  if (octets.readUInt32LE(copie + TABLE.magie) !== MAGIE) return false;
  const { debut, taille } = TABLE;
  if (
    somme(octets.subarray(copie + debut, copie + debut + taille)) !== octets.readUInt16LE(copie + TABLE.somme)
  )
    return false;
  return BLOCS.every((b) => {
    const attendue = somme(octets.subarray(copie + b.debut, copie + b.debut + b.taille));
    return (
      attendue === octets.readUInt16LE(copie + b.debut + b.taille + 2) &&
      attendue === octets.readUInt16LE(copie + debut + 2 * b.bloc)
    );
  });
}

function texte(octets, debut, longueur) {
  let lu = "";
  for (let i = debut; i < debut + longueur; i += 2) {
    const c = octets.readUInt16LE(i);
    if (!c || c === 0xffff) break;
    // Les signes ♂ et ♀ ont leur propre place dans ces jeux.
    lu += c === 0x246d ? "♂" : c === 0x246e ? "♀" : String.fromCharCode(c);
  }
  return lu;
}

const nomDeBoite = (octets, copie, n) =>
  texte(
    octets,
    copie +
      (n < BOITES_D_ORIGINE
        ? 4 + n * NOM_DE_BOITE
        : NOMS_EN_PLUS.debut + (n - BOITES_D_ORIGINE) * NOM_DE_BOITE),
    NOM_DE_BOITE,
  );

/** Le décor de chaque boîte, rangé juste après les noms. */
const fondDeBoite = (octets, copie, n) =>
  octets[
    copie +
      (n < BOITES_D_ORIGINE
        ? 4 + BOITES_D_ORIGINE * NOM_DE_BOITE + n
        : NOMS_EN_PLUS.debut + (BOITES - BOITES_D_ORIGINE) * NOM_DE_BOITE + n - BOITES_D_ORIGINE)
  ];

const placeDans = (copie, boite, place) => copie + boiteDe(boite).debut + place * POKEMON;

/** Les Pokémon en clair, ou l'état « vide » (jamais sauvegardé) ou « illisible ». */
function lire(octets) {
  const vide = (etat) => ({ etat, dresseur: "", equipe: [], boites: [] });
  if (octets.length !== TAILLE) return vide("illisible");
  const copie = [0, COPIE].find((c) => copieValable(octets, c));
  if (copie === undefined) return vide(octets.readUInt32LE(TABLE.magie) === MAGIE ? "illisible" : "vide");
  const equipe = copie + EQUIPE.debut;
  const nombre = Math.min(6, octets.readUInt32LE(equipe + 4));
  return {
    etat: "lue",
    dresseur: texte(octets, copie + DRESSEUR.debut + 4, 16),
    equipe: Array.from({ length: nombre }, (_, i) =>
      ouvrir(octets.subarray(equipe + 8 + i * POKEMON_EQUIPE)),
    ).filter(Boolean),
    boites: Array.from({ length: BOITES }, (_boite, n) => ({
      nom: nomDeBoite(octets, copie, n),
      fond: fondDeBoite(octets, copie, n),
      places: Array.from({ length: PLACES }, (_place, i) => ouvrir(octets.subarray(placeDans(copie, n, i)))),
    })),
  };
}

/* ---- Ce que la page montre ---- */

const BALLS_EN_PLUS = { 25: 576 };
const objetDeBall = (ball) => (ball <= 16 ? ball : (BALLS_EN_PLUS[ball] ?? 475 + ball));

/**
 * Le jeu ne garde que huit bits du talent, et le hack en a plus de 255 : ceux de l'espèce (« h » dans la
 * fiche) disent lequel c'est. Sans eux, on prend le numéro tel quel.
 */
const talentDe = (octet, espece) => espece?.h?.find((talent) => (talent & 0xff) === octet) ?? octet;

/** Comme l'outil de la banque (banque/Modeles.cs). « fiche » : les données de la run. */
function decrire(clair, { cle, fiche, zones, langue }) {
  const hack = PAR_CLE[cle];
  const l = langue === "en" ? 1 : 0;
  const u16 = (i) => clair.readUInt16LE(i);
  const interne = u16(8);
  const espece = hack.national[interne] ?? interne;
  const forme = clair[0x40] >> 3;
  const donnees = fiche.especes[`${espece}-${forme}`] ?? fiche.especes[espece];
  if (!donnees) return null;
  const genes = clair.readUInt32LE(0x38);
  const oeuf = !!((genes >>> 30) & 1);
  const iv = [0, 5, 10, 20, 25, 15].map((d) => (genes >>> d) & 31);
  const talent = talentDe(clair[0x15], donnees);
  const objet = u16(0x0a);
  const experience = clair.readUInt32LE(0x10);
  const [annee, mois, jour] = clair.subarray(0x7b, 0x7e);
  const deux = (n) => String(n).padStart(2, "0");
  return {
    octets: clair.toString("base64"),
    generation: 5,
    espece,
    forme,
    nom: (fiche.especes[espece] ?? donnees).n[l],
    surnom: genes >>> 31 && !oeuf ? texte(clair, 0x48, 0x16) : null,
    niveau: niveauDe(courbeDe(hack, espece), experience),
    experience,
    sexe: clair[0x40] & 4 ? null : clair[0x40] & 2 ? "♀" : "♂",
    eclat: u16(0) ^ u16(2) ^ u16(0x0c) ^ u16(0x0e),
    oeuf,
    types: donnees.t,
    numeroTalent: talent,
    secondTalent: false,
    talent: fiche.talents[talent]?.[l] ?? "",
    numeroNature: clair[0x41],
    nature: NATURES[clair[0x41]]?.[l] ?? "",
    objet: objet ? (fiche.objets[objet] ?? "") : null,
    ball: fiche.objets[objetDeBall(clair[0x83])] ?? "",
    attaques: [0, 1, 2, 3]
      .map((i) => ({ id: u16(0x28 + 2 * i), pp: clair[0x30 + i], plus: clair[0x34 + i] }))
      .filter(({ id }) => fiche.attaques[id])
      .map(({ id, pp, plus }) => {
        const attaque = fiche.attaques[id];
        return {
          id,
          nom: attaque[l],
          type: attaque[2],
          pp,
          ppMax: attaque[6] + Math.floor((attaque[6] * plus) / 5),
          plus,
        };
      }),
    base: donnees.s,
    individuelles: iv,
    effort: [0x18, 0x19, 0x1a, 0x1c, 0x1d, 0x1b].map((i) => clair[i]),
    numero: clair.readUInt32LE(0),
    dresseur: texte(clair, 0x68, 0x10),
    numeroDresseur: u16(0x0c),
    origine: hack.nom,
    lieu: Object.values(zones ?? {}).find((zone) => zone[2] === u16(0x80))?.[l] ?? "",
    niveauRencontre: clair[0x84] & 0x7f,
    date: mois && jour ? `${2000 + annee}-${deux(mois)}-${deux(jour)}` : null,
  };
}

/* ---- Poser des Pokémon ---- */

function resommer(octets, copie, bloc) {
  const crc = somme(octets.subarray(copie + bloc.debut, copie + bloc.debut + bloc.taille));
  octets.writeUInt16LE(crc, copie + bloc.debut + bloc.taille + 2);
  octets.writeUInt16LE(crc, copie + TABLE.debut + 2 * bloc.bloc);
  const { debut, taille } = TABLE;
  octets.writeUInt16LE(somme(octets.subarray(copie + debut, copie + debut + taille)), copie + TABLE.somme);
}

function premiereLibre(octets, copie) {
  for (let boite = 0; boite < BOITES; boite++)
    for (let place = 0; place < PLACES; place++)
      if (estLibre(octets.subarray(placeDans(copie, boite, place)))) return { boite, place };
  return null;
}

/** Les points qui donnent ce niveau dans la courbe d'origine, sans toucher à ceux qui le donnent déjà. */
function experiencePour(hack, clair, niveau) {
  const interne = clair.readUInt16LE(8);
  const courbe = courbeDe(hack, hack.national[interne] ?? interne);
  const actuelle = clair.readUInt32LE(0x10);
  return niveauDe(courbe, actuelle) === niveau ? actuelle : points(courbe, niveau);
}

/**
 * La place du Pokédex étendu si on peut écrire dans cette sauvegarde. Les deux copies doivent être bonnes
 * et égales : sinon le jeu a été coupé pendant qu'il sauvegardait.
 */
function pokedexSiSure(source) {
  const fin = TABLE.somme + 2;
  const saine =
    source.length === TAILLE &&
    copieValable(source, 0) &&
    source.subarray(0, fin).equals(source.subarray(COPIE, COPIE + fin));
  return saine ? pokedexLie(source) : undefined;
}

/**
 * Pose chaque Pokémon à la première place libre et rend une nouvelle sauvegarde, avec le même bilan que
 * l'outil de la banque. « octets » : null si rien n'est posé ou si la sauvegarde n'est pas sûre.
 */
function poser(source, cle, voyageurs) {
  const pokedex = pokedexSiSure(source);
  if (pokedex === undefined) return { octets: null, poses: [] };
  const octets = Buffer.from(source);
  const poses = voyageurs.map(({ id, octets: range, niveau, experience }) => {
    const clair = Buffer.from(range, "base64");
    if (clair.length !== POKEMON || sommeDe(clair) !== clair.readUInt16LE(6))
      return { id, refus: "illisible" };
    const libre = premiereLibre(octets, 0);
    if (!libre) return { id, refus: "plein" };
    clair.writeUInt32LE(experience ?? experiencePour(PAR_CLE[cle], clair, niveau), 0x10);
    const ferme = fermer(clair);
    for (const copie of [0, COPIE]) {
      ferme.copy(octets, placeDans(copie, libre.boite, libre.place));
      resommer(octets, copie, boiteDe(libre.boite));
    }
    return { id, refus: null, ...libre };
  });
  relier(octets, pokedex);
  return { octets: poses.some((pose) => !pose.refus) ? octets : null, poses };
}

/** Relit une sauvegarde écrite : seules les places annoncées ont changé, et les deux copies sont bonnes. */
function estIntacte(avant, apres, poses) {
  if (apres.length !== avant.length || ![0, COPIE].every((copie) => copieValable(apres, copie))) return false;
  const pokedex = pokedexLie(apres);
  if (pokedex === undefined) return false;
  const remise = Buffer.from(apres);
  for (const { refus, boite, place } of poses) {
    if (refus) continue;
    if (!ouvrir(apres.subarray(placeDans(0, boite, place)))) return false;
    for (const copie of [0, COPIE]) {
      const ici = placeDans(copie, boite, place);
      avant.copy(remise, ici, ici, ici + POKEMON);
      resommer(remise, copie, boiteDe(boite));
    }
  }
  relier(remise, pokedex);
  return remise.equals(avant);
}

/* ---- Enlever des Pokémon ---- */

/** Une place vide telle que le jeu l'écrit : des zéros, chiffrés. */
const PLACE_VIDE = Buffer.alloc(POKEMON_EQUIPE);
chiffrer(PLACE_VIDE, 0);
chiffrer(PLACE_VIDE, 0, POKEMON, POKEMON_EQUIPE);

const BLOC_EQUIPE = BLOCS.find(({ debut }) => debut === EQUIPE.debut);
const PV = 0x8e;
const placeEquipe = (copie, i) => copie + EQUIPE.debut + 8 + i * POKEMON_EQUIPE;
const nombreEquipe = (octets) => Math.min(6, octets.readUInt32LE(EQUIPE.debut + 4));

/** Les PV sont chiffrés à part, par le pid. */
function peutSeBattre(octets, i) {
  const brut = Buffer.from(octets.subarray(placeEquipe(0, i), placeEquipe(0, i + 1)));
  const clair = ouvrir(brut);
  if (!clair || (clair.readUInt32LE(0x38) >>> 30) & 1) return false;
  chiffrer(brut, brut.readUInt32LE(0), POKEMON, POKEMON_EQUIPE);
  return brut.readUInt16LE(PV) > 0;
}

const estLa = (octets, ici, voulu) =>
  ouvrir(octets.subarray(ici, ici + POKEMON))?.toString("base64") === voulu;

function retirerDeLaBoite(octets, { boite, place, octets: voulu }) {
  const existe = boite >= 0 && boite < BOITES && place >= 0 && place < PLACES;
  if (!existe || !estLa(octets, placeDans(0, boite, place), voulu)) return "change";
  for (const copie of [0, COPIE]) {
    PLACE_VIDE.copy(octets, placeDans(copie, boite, place), 0, POKEMON);
    resommer(octets, copie, boiteDe(boite));
  }
  return null;
}

/** Ceux qui le suivent avancent d'une place. */
function retirerDeLEquipe(octets, { place, octets: voulu }) {
  const nombre = nombreEquipe(octets);
  if (!(place >= 0 && place < nombre) || !estLa(octets, placeEquipe(0, place), voulu)) return "change";
  // Comme au PC du jeu : il faut garder un Pokémon capable de se battre.
  const autres = Array.from({ length: nombre }, (_, i) => i).filter((i) => i !== place);
  if (!autres.some((i) => peutSeBattre(octets, i))) return "dernier";
  for (const copie of [0, COPIE]) {
    octets.copyWithin(placeEquipe(copie, place), placeEquipe(copie, place + 1), placeEquipe(copie, nombre));
    PLACE_VIDE.copy(octets, placeEquipe(copie, nombre - 1));
    octets.writeUInt32LE(nombre - 1, copie + EQUIPE.debut + 4);
    resommer(octets, copie, BLOC_EQUIPE);
  }
  return null;
}

/**
 * Enlève ces Pokémon et rend une nouvelle sauvegarde, avec le même bilan que l'outil de la banque.
 * « boite » null : l'équipe. « octets » : null si rien n'est enlevé ou si la sauvegarde n'est pas sûre.
 */
function retirer(source, partants) {
  const pokedex = pokedexSiSure(source);
  if (pokedex === undefined) return { octets: null, poses: [] };
  const octets = Buffer.from(source);
  // De la fin vers le début : retirer un Pokémon de l'équipe avance ceux qui le suivent.
  const poses = [...partants]
    .sort((a, b) => b.place - a.place)
    .map((partant) => {
      const { id, boite, place } = partant;
      const refus = boite === null ? retirerDeLEquipe(octets, partant) : retirerDeLaBoite(octets, partant);
      return { id, refus, boite, place };
    });
  relier(octets, pokedex);
  return { octets: poses.some((pose) => !pose.refus) ? octets : null, poses };
}

/** Relit une sauvegarde écrite : il ne manque que ceux qui sont partis, et rien d'autre n'a changé. */
function estBienRetire(avant, apres, poses) {
  if (apres.length !== avant.length || ![0, COPIE].every((copie) => copieValable(apres, copie))) return false;
  const pokedex = pokedexLie(apres);
  if (pokedex === undefined) return false;
  const partis = poses.filter(({ refus }) => !refus);
  const attendue = lire(avant);
  for (const { boite, place } of partis) if (boite !== null) attendue.boites[boite].places[place] = null;
  const deLEquipe = new Set(partis.filter(({ boite }) => boite === null).map(({ place }) => place));
  const relue = lire(apres);
  const enTexte = (pokemons) => pokemons.map((clair) => clair?.toString("base64") ?? null).join();
  if (nombreEquipe(apres) !== nombreEquipe(avant) - deLEquipe.size) return false;
  if (enTexte(relue.equipe) !== enTexte(attendue.equipe.filter((_, i) => !deLEquipe.has(i)))) return false;
  if (relue.boites.some(({ places }, n) => enTexte(places) !== enTexte(attendue.boites[n].places)))
    return false;
  const remise = Buffer.from(apres);
  const touches = new Set(partis.map(({ boite }) => (boite === null ? BLOC_EQUIPE : boiteDe(boite))));
  for (const bloc of touches)
    for (const copie of [0, COPIE]) {
      const ici = copie + bloc.debut;
      avant.copy(remise, ici, ici, ici + bloc.taille);
      resommer(remise, copie, bloc);
    }
  relier(remise, pokedex);
  return remise.equals(avant);
}

module.exports = {
  empreinte,
  sceau,
  lire,
  decrire,
  poser,
  estIntacte,
  retirer,
  estBienRetire,
  ouvrir,
  fermer,
  ORDRES,
  points,
  niveauDe,
};
