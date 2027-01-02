// Les Pokémon dans la sauvegarde d'un hack GBA que PKHeX ne sait pas lire : les secteurs sont ceux du jeu
// d'origine, mais les Pokémon, les objets et les attaques ont d'autres numéros. Relevé sur Inclement Emerald 1.13,
// SoulGold 1.2.1, Wishes of Tomorrow 1.3.3 et Radical Red 4.1. Mêmes fonctions que sauvegarde-hack.cjs.
const compact = require("./compact.cjs");
const serre = require("./serre.cjs");
const reduit = require("./reduit.cjs");
const { NATURES } = require("./objets.cjs");
const { ORDRES, niveauDe } = require("./sauvegarde-hack.cjs");

const TAILLE = 0x20000;
/** mGBA range l'horloge de la cartouche à la suite. */
const HORLOGE = 16;
const bonneTaille = ({ length }) => length === TAILLE || length === TAILLE + HORLOGE;
const SECTEUR = 0x1000;
const DONNEES = 0xf80;
const PIED = { numero: 0xff4, somme: 0xff6, magie: 0xff8, compteur: 0xffc };
/** Le jeu sauvegarde une fois dans les 14 premiers secteurs, une fois dans les 14 suivants. */
const MORCEAUX = 14;
const COPIES = [0, 14];
/** Ce que les secteurs d'une copie contiennent : le joueur, la partie en quatre morceaux, le PC en neuf. */
const PARTIE = 1;
const PC = 5;

const EQUIPE = { nombre: 0x234, debut: 0x238 };
const PLACES = 30;
const SANS_LETTRE = 0xff;
const NOM_DE_BOITE = 9;

function somme(octets) {
  let total = 0;
  for (let i = 0; i < octets.length; i += 4) total = (total + octets.readUInt32LE(i)) >>> 0;
  return ((total >>> 16) + total) & 0xffff;
}

const FIN = 0xff;
/** Les lettres du jeu, de 0x00 à 0x29 puis de 0xa1 à 0xee. */
const LETTRES = [
  [0x00, " ÀÁÂÇÈÉÊËÌ ÎÏÒÓÔŒÙÚÛÑßàá çèéêëì îïòóôœùúûñ"],
  [0xa1, "0123456789!?.-・…“”‘’♂♀ , /ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"],
  [0xf0, ":ÄÖÜäöü"],
];

function texte(octets, debut, longueur) {
  let lu = "";
  for (let i = debut; i < debut + longueur && octets[i] !== FIN; i++) {
    const [premier, suite] = LETTRES.findLast(([rang]) => rang <= octets[i]);
    lu += suite[octets[i] - premier] ?? "?";
  }
  return lu.trim();
}

/* ---- Inclement Emerald : quatre morceaux mélangés selon le pid, chiffrés avec le numéro de dresseur ---- */

const OCTETS = 80;
const DEBUT = 0x20;
const MORCEAU = 12;
const SOMME = 0x1c;

function chiffrer(octets) {
  const cle = (octets.readUInt32LE(0) ^ octets.readUInt32LE(4)) >>> 0;
  for (let i = DEBUT; i < OCTETS; i += 4) octets.writeUInt32LE((octets.readUInt32LE(i) ^ cle) >>> 0, i);
}

function sommeDe(clair) {
  let total = 0;
  for (let i = DEBUT; i < OCTETS; i += 2) total = (total + clair.readUInt16LE(i)) & 0xffff;
  return total;
}

const ordreDe = (octets) => ORDRES[octets.readUInt32LE(0) % 24];

/** Les octets en clair, ou null si la place est vide ou abîmée. */
function demeler(brut) {
  const octets = Buffer.from(brut.subarray(0, OCTETS));
  chiffrer(octets);
  const clair = Buffer.from(octets);
  ordreDe(octets).forEach((ou, i) =>
    octets.copy(clair, DEBUT + i * MORCEAU, DEBUT + ou * MORCEAU, DEBUT + (ou + 1) * MORCEAU),
  );
  return sommeDe(clair) === clair.readUInt16LE(SOMME) && clair.readUInt16LE(DEBUT) ? clair : null;
}

function remeler(clair) {
  const octets = Buffer.from(clair);
  octets.writeUInt16LE(sommeDe(clair), SOMME);
  ordreDe(clair).forEach((ou, i) =>
    clair.copy(octets, DEBUT + ou * MORCEAU, DEBUT + i * MORCEAU, DEBUT + (i + 1) * MORCEAU),
  );
  chiffrer(octets);
  return octets;
}

function lireChamps(clair) {
  const u16 = (i) => clair.readUInt16LE(i);
  const [croissance, attaques, effort, divers] = [0, 1, 2, 3].map((i) => DEBUT + i * MORCEAU);
  const genes = clair.readUInt32LE(divers + 4);
  const rencontre = u16(divers + 2);
  return {
    espece: u16(croissance),
    pid: clair.readUInt32LE(0),
    oeuf: !!((genes >>> 30) & 1),
    talent: (clair[divers + 8] >> 5) & 3,
    nature: (rencontre >> 10) & 31,
    niveauRencontre: rencontre & 0x7f,
    zone: clair[divers + 1],
    objet: u16(croissance + 2),
    experience: clair.readUInt32LE(croissance + 4),
    eclat: u16(0) ^ u16(2) ^ u16(4) ^ u16(6),
    ball: u16(croissance + 10) & 31,
    attaques: [0, 1, 2, 3].map((i) => ({
      id: u16(attaques + 2 * i),
      pp: clair[attaques + 8 + i],
      plus: (clair[croissance + 8] >> (2 * i)) & 3,
    })),
    // Le jeu range la vitesse avant les deux spéciales.
    genes: [0, 5, 10, 20, 25, 15].map((d) => (genes >>> d) & 31),
    effort: [0, 1, 2, 4, 5, 3].map((i) => clair[effort + i]),
  };
}

const INCLEMENT = {
  magie: 0x08012025,
  remplis: [0xf2c, ...Array(3).fill(DONNEES), 0x98c, ...Array(8).fill(DONNEES), 0x7d0],
  boites: 14,
  premier: 4,
  pokemon: OCTETS,
  equipier: { taille: 100, pv: 0x56, lettre: 0x55 },
  surnom: { debut: 8, longueur: 10 },
  dresseur: { debut: 0x14, longueur: 7 },
  ouvrir: demeler,
  fermer: remeler,
  lireChamps,
  valable: (clair) => sommeDe(clair) === clair.readUInt16LE(SOMME),
  avecExperience(clair, experience) {
    clair.writeUInt32LE(experience, DEBUT + 4);
    return clair;
  },
};

/* ---- Wishes of Tomorrow : le même rangement, des champs plus serrés et quatre fusions après les boîtes ---- */

const WISHES = {
  ...INCLEMENT,
  remplis: [0xf44, ...Array(3).fill(DONNEES), 0xefc, ...Array(8).fill(DONNEES), 0x960],
  lireChamps: serre.lire,
  avecExperience: serre.avecExperience,
};

/* ---- SoulGold : Pokémon en clair, et 21 boîtes qui débordent sur les derniers secteurs ---- */

const BX21 = 0x31325842;
/** La copie, puis les quatre derniers secteurs : une fin de PC et un débordement pour chacune. */
const FIN_DE_PC = 28;
const DEBORDEMENT = 30;
const ENTETE = 16;
/** La fin du PC a sa propre en-tête, et le Panthéon à sa suite. */
const SUITE = { debut: 12, pc: 1832, somme: 3420 };

/** Le numéro du format, puis une somme suivie de son inverse. */
function estSignee(octets, debut, longueur, utile) {
  const ecrite = octets.readUInt16LE(debut + 8);
  return (
    octets.readUInt32LE(debut) === BX21 &&
    octets.readUInt16LE(debut + 4) === 1 &&
    octets.readUInt16LE(debut + 6) === longueur &&
    octets.readUInt16LE(debut + 10) === (~ecrite & 0xffff) &&
    somme(utile) === ecrite
  );
}

function signer(octets, debut, utile) {
  const calculee = somme(utile);
  octets.writeUInt16LE(calculee, debut + 8);
  octets.writeUInt16LE(~calculee & 0xffff, debut + 10);
}

const suiteDe = (octets, debut) => octets.subarray(debut + SUITE.debut, debut + SUITE.debut + SUITE.somme);

const SOULGOLD = {
  magie: 0x21325842,
  remplis: [0xb30, ...Array(3).fill(DONNEES), 0xdd4, ...Array(11).fill(DONNEES)],
  boites: 21,
  premier: 404,
  pokemon: compact.TAILLE,
  equipier: { taille: 96, pv: 82, lettre: 81 },
  surnom: compact.SURNOM,
  dresseur: compact.DRESSEUR,
  ouvrir: (brut) => (compact.valable(brut) ? Buffer.from(brut.subarray(0, compact.TAILLE)) : null),
  fermer: (clair) => Buffer.from(clair),
  lireChamps: compact.lire,
  valable: compact.valable,
  avecExperience: compact.avecExperience,
  annexes: (copie) => [DEBORDEMENT + copie, FIN_DE_PC + copie],
  /** Où le PC continue après ses neuf secteurs. */
  suite: (ou, [debordement, fin]) => [
    [debordement, DONNEES],
    [ou[PC - 1] + 1562, 1944],
    [fin + SUITE.debut, SUITE.pc],
  ],
  estEntier(octets, pc, [, fin]) {
    return (
      pc.readUInt32LE(12) === ~BX21 >>> 0 &&
      estSignee(pc, 0, pc.length - ENTETE, pc.subarray(ENTETE)) &&
      estSignee(octets, fin, SUITE.somme, suiteDe(octets, fin))
    );
  },
  sceller: (pc) => signer(pc, 0, pc.subarray(ENTETE)),
  scellerFin: (octets, [, fin]) => signer(octets, fin, suiteDe(octets, fin)),
};

/* ---- Radical Red : 25 boîtes de Pokémon réduits, dont les six dernières logent là où il restait de la place ---- */

const SECTEUR_ROUGE = 0xff0;
const DEBORDE = { premiere: 19, debut: 0x83d0 };
const BOITE_ROUGE = PLACES * reduit.TAILLE;

const RADICAL = {
  magie: 0x08012025,
  remplis: [0xf24, ...Array(3).fill(SECTEUR_ROUGE), 0xd98, ...Array(8).fill(SECTEUR_ROUGE), 0x450],
  equipe: { nombre: 0x34, debut: 0x38 },
  boites: 25,
  premier: 4,
  pokemon: reduit.TAILLE,
  equipier: { taille: 100, pv: 0x56, lettre: 0x55 },
  surnom: reduit.SURNOM,
  dresseur: reduit.DRESSEUR,
  ouvrir(brut) {
    const octets = Buffer.from(brut.subarray(0, reduit.TAILLE));
    return reduit.valable(octets) ? octets : null;
  },
  ouvrirEquipier(brut) {
    const octets = reduit.reduire(brut);
    return reduit.valable(octets) ? octets : null;
  },
  fermer: (clair) => Buffer.from(clair),
  lireChamps: reduit.lire,
  valable: reduit.valable,
  avecExperience: reduit.avecExperience,
  debutDeBoite: (n) =>
    n < DEBORDE.premiere ? 4 + n * BOITE_ROUGE : DEBORDE.debut + (n - DEBORDE.premiere) * BOITE_ROUGE,
  // Les noms et les fonds des boîtes 15 et suivantes sont devant ceux des 14 premières.
  nomDeBoite: (n) => (n < 14 ? 0x8344 + n * NOM_DE_BOITE : 0x8344 - (n - 13) * NOM_DE_BOITE),
  fondDeBoite: (n) => (n < 14 ? 0x83c2 + n : 0x8128 + n - 14),
  /** Les boîtes 20 à 22 dans les deux derniers secteurs, 23 et 24 avec la partie, 25 avec le joueur. */
  suite: (ou) => [
    [30 * SECTEUR + 0xb0c, 0x4e4],
    [31 * SECTEUR, 0xf80],
    [ou[2] + 0xf18, 0xd8],
    [ou[3], 0xcc0],
    [ou[0] + 0xb0, BOITE_ROUGE],
  ],
};

/* ---- La sauvegarde ---- */

/** De quoi lire et écrire les sauvegardes de ce format. */
function pour(format) {
  const { boites: BOITES, pokemon: POKEMON, equipier: EQUIPIER, ouvrir, fermer } = format;
  const equipe = format.equipe ?? EQUIPE;
  const ouvrirEquipier = format.ouvrirEquipier ?? ouvrir;
  const debutDeBoite = format.debutDeBoite ?? ((n) => format.premier + n * PLACES * POKEMON);
  const nomDeBoite = format.nomDeBoite ?? ((n) => debutDeBoite(BOITES) + n * NOM_DE_BOITE);
  const fondDeBoite = format.fondDeBoite ?? ((n) => nomDeBoite(BOITES) + n);

  /** Une place libre n'a que des zéros. Une place abîmée n'est pas libre : on n'écrit pas dessus. */
  const estLibre = (brut) => brut.subarray(0, POKEMON).every((x) => !x);

  function estBon(octets, debut, numero) {
    return (
      octets.readUInt32LE(debut + PIED.magie) === format.magie &&
      somme(octets.subarray(debut, debut + format.remplis[numero])) ===
        octets.readUInt16LE(debut + PIED.somme)
    );
  }

  /**
   * L'adresse de chaque morceau, puis celle des secteurs en plus, ou null si cette copie n'est pas complète.
   * Le jeu fait tourner les 14 premiers.
   */
  function morceauxDe(octets, premier, copie) {
    const ou = [];
    for (let secteur = premier; secteur < premier + MORCEAUX; secteur++) {
      const debut = secteur * SECTEUR;
      const numero = octets.readUInt16LE(debut + PIED.numero);
      if (numero >= MORCEAUX || !estBon(octets, debut, numero)) return null;
      ou[numero] = debut;
    }
    if (Object.keys(ou).length !== MORCEAUX) return null;
    if (!format.annexes) return ou;
    const compteur = octets.readUInt32LE(ou[0] + PIED.compteur);
    for (const secteur of format.annexes(copie)) {
      const debut = secteur * SECTEUR;
      const aSaPlace = octets.readUInt16LE(debut + PIED.numero) === secteur;
      const ensemble = octets.readUInt32LE(debut + PIED.compteur) === compteur;
      if (!aSaPlace || !ensemble || !estBon(octets, debut, ou.length)) return null;
      ou.push(debut);
    }
    return format.estEntier(octets, lirePc(octets, ou), ou.slice(MORCEAUX)) ? ou : null;
  }

  /** Les morceaux de la dernière sauvegarde, celle que le jeu chargera, ou null. */
  function derniere(octets) {
    if (!bonneTaille(octets)) return null;
    const [une, autre] = COPIES.map((premier, copie) => morceauxDe(octets, premier, copie));
    if (!une || !autre) return une ?? autre;
    const [a, b] = [une, autre].map((ou) => octets.readUInt32LE(ou[0] + PIED.compteur));
    // Après le plus grand nombre, le compteur repart de zéro.
    if ((a === 0xffffffff && !b) || (b === 0xffffffff && !a)) return a ? autre : une;
    return a < b ? autre : une;
  }

  /** Le PC tient sur neuf secteurs ou plus, et un Pokémon peut être à cheval sur deux. */
  const plagesDuPc = (ou) => [
    ...ou.slice(PC, MORCEAUX).map((debut, i) => [debut, format.remplis[PC + i]]),
    ...(format.suite?.(ou, ou.slice(MORCEAUX)) ?? []),
  ];
  const lirePc = (octets, ou) =>
    Buffer.concat(plagesDuPc(ou).map(([debut, longueur]) => octets.subarray(debut, debut + longueur)));

  function resommer(octets, ou, numero) {
    const debut = ou[numero];
    octets.writeUInt16LE(somme(octets.subarray(debut, debut + format.remplis[numero])), debut + PIED.somme);
  }

  function ecrirePc(octets, ou, pc) {
    format.sceller?.(pc);
    let ici = 0;
    for (const [debut, longueur] of plagesDuPc(ou)) {
      pc.copy(octets, debut, ici, ici + longueur);
      ici += longueur;
    }
    format.scellerFin?.(octets, ou.slice(MORCEAUX));
    for (let numero = 0; numero < ou.length; numero++) resommer(octets, ou, numero);
  }

  const placeDans = (boite, place) => debutDeBoite(boite) + place * POKEMON;
  const placeEquipe = (ou, i) => ou[PARTIE] + equipe.debut + i * EQUIPIER.taille;
  const nombreEquipe = (octets, ou) => Math.min(6, octets[ou[PARTIE] + equipe.nombre]);
  const equipier = (octets, ici) => ouvrirEquipier(octets.subarray(ici, ici + EQUIPIER.taille));

  /** Les Pokémon en clair, ou l'état « vide » (jamais sauvegardé) ou « illisible ». */
  function lire(octets) {
    const ou = derniere(octets);
    if (!ou) {
      const neuve = bonneTaille(octets) && octets.subarray(0, 28 * SECTEUR).every((x) => x === 0xff);
      return { etat: neuve ? "vide" : "illisible", dresseur: "", equipe: [], boites: [] };
    }
    const pc = lirePc(octets, ou);
    return {
      etat: "lue",
      dresseur: texte(octets, ou[0], 8),
      equipe: Array.from({ length: nombreEquipe(octets, ou) }, (_, i) =>
        equipier(octets, placeEquipe(ou, i)),
      ).filter(Boolean),
      boites: Array.from({ length: BOITES }, (_boite, n) => ({
        nom: texte(pc, nomDeBoite(n), NOM_DE_BOITE),
        fond: pc[fondDeBoite(n)],
        places: Array.from({ length: PLACES }, (_place, i) => ouvrir(pc.subarray(placeDans(n, i)))),
      })),
    };
  }

  /* ---- Ce que la page montre ---- */

  /** Comme l'outil de la banque (banque/Modeles.cs). « fiche » : les données de la run. */
  function decrire(clair, { nom: origine, fiche, zones, langue }) {
    const l = langue === "en" ? 1 : 0;
    const lu = format.lireChamps(clair);
    const [espece, forme = 0] = String(fiche.internes[lu.espece] ?? "")
      .split("-")
      .map(Number);
    const donnees = fiche.especes[`${espece}-${forme}`] ?? fiche.especes[espece];
    if (!donnees) return null;
    const { pid, oeuf, nature, objet, experience } = lu;
    const talent = lu.talentDonne || donnees.k?.[lu.talent] || donnees.k?.[0] || 0;
    const deLEspece = (fiche.especes[espece] ?? donnees).n;
    // Le jeu ne dit pas s'il a un surnom : c'en est un quand ce n'est pas le nom de son espèce.
    const surnom = texte(clair, format.surnom.debut, format.surnom.longueur);
    const memeNom = deLEspece.some((n) => n.toLowerCase() === surnom.toLowerCase());
    return {
      octets: clair.toString("base64"),
      generation: 3,
      espece,
      forme,
      nom: deLEspece[l],
      surnom: memeNom || oeuf ? null : surnom,
      niveau: niveauDe(donnees.c ?? 0, experience),
      experience,
      sexe: donnees.g === 255 ? null : (pid & 0xff) < donnees.g || donnees.g === 254 ? "♀" : "♂",
      eclat: lu.eclat,
      oeuf,
      types: donnees.t,
      numeroTalent: talent,
      // Null : « talent » est déjà le bon.
      secondTalent: null,
      talent: fiche.talents[talent]?.[l] ?? "",
      numeroNature: nature,
      nature: NATURES[nature]?.[l] ?? "",
      objet: objet ? (fiche.objets[objet] ?? "") : null,
      ball: fiche.objets[lu.ball] ?? "",
      attaques: lu.attaques
        .map((a) => ({ ...a, id: fiche.attaquesDuJeu ? fiche.attaquesDuJeu[a.id] : a.id }))
        .filter(({ id }) => fiche.attaques[id])
        .map(({ id, pp, plus }) => {
          const attaque = fiche.attaques[id];
          const ppMax = attaque[6] + Math.floor((attaque[6] * plus) / 5);
          return { id, nom: attaque[l], type: attaque[2], pp: pp ?? ppMax, ppMax, plus };
        }),
      base: donnees.s,
      individuelles: lu.genes,
      effort: lu.effort,
      numero: pid,
      dresseur: texte(clair, format.dresseur.debut, format.dresseur.longueur),
      numeroDresseur: clair.readUInt16LE(4),
      origine,
      lieu: Object.values(zones ?? {}).find((zone) => zone[2] === lu.zone)?.[l] ?? "",
      niveauRencontre: lu.niveauRencontre,
      date: null,
    };
  }

  /* ---- Poser des Pokémon ---- */

  function premiereLibre(pc) {
    for (let boite = 0; boite < BOITES; boite++)
      for (let place = 0; place < PLACES; place++)
        if (estLibre(pc.subarray(placeDans(boite, place)))) return { boite, place };
    return null;
  }

  /**
   * Pose chaque Pokémon à la première place libre et rend une nouvelle sauvegarde, avec le même bilan que
   * l'outil de la banque. « octets » : null si rien n'est posé ou si la sauvegarde n'est pas sûre.
   */
  function poser(source, _cle, voyageurs) {
    const ou = derniere(source);
    if (!ou) return { octets: null, poses: [] };
    const pc = lirePc(source, ou);
    const poses = voyageurs.map(({ id, octets: range, experience }) => {
      const clair = Buffer.from(range, "base64");
      if (clair.length !== POKEMON || !format.valable(clair)) return { id, refus: "illisible" };
      const libre = premiereLibre(pc);
      if (!libre) return { id, refus: "plein" };
      const ajuste = Number.isInteger(experience) ? format.avecExperience(clair, experience) : clair;
      fermer(ajuste).copy(pc, placeDans(libre.boite, libre.place));
      return { id, refus: null, ...libre };
    });
    if (!poses.some((pose) => !pose.refus)) return { octets: null, poses };
    const octets = Buffer.from(source);
    ecrirePc(octets, ou, pc);
    return { octets, poses };
  }

  /** Relit une sauvegarde écrite : seules les places annoncées ont changé. */
  function estIntacte(avant, apres, poses) {
    const ou = derniere(avant);
    const relue = derniere(apres);
    if (!ou || !relue || ou.join() !== relue.join()) return false;
    const pc = lirePc(apres, ou);
    for (const { refus, boite, place } of poses) {
      if (refus) continue;
      const ici = placeDans(boite, place);
      if (!ouvrir(pc.subarray(ici, ici + POKEMON))) return false;
      pc.fill(0, ici, ici + POKEMON);
    }
    const remise = Buffer.from(apres);
    ecrirePc(remise, ou, pc);
    return remise.equals(avant);
  }

  /* ---- Enlever des Pokémon ---- */

  const estLa = (clair, voulu) => clair?.toString("base64") === voulu;

  function retirerDeLaBoite(pc, { boite, place, octets: voulu }) {
    const existe = boite >= 0 && boite < BOITES && place >= 0 && place < PLACES;
    const ici = placeDans(boite, place);
    if (!existe || !estLa(ouvrir(pc.subarray(ici, ici + POKEMON)), voulu)) return "change";
    pc.fill(0, ici, ici + POKEMON);
    return null;
  }

  function peutSeBattre(octets, ici) {
    const clair = equipier(octets, ici);
    return !!clair && !format.lireChamps(clair).oeuf && octets.readUInt16LE(ici + EQUIPIER.pv) > 0;
  }

  /** Ceux qui le suivent avancent d'une place. */
  function retirerDeLEquipe(octets, ou, { place, octets: voulu }) {
    const nombre = nombreEquipe(octets, ou);
    if (!(place >= 0 && place < nombre) || !estLa(equipier(octets, placeEquipe(ou, place)), voulu))
      return "change";
    // Sa lettre est rangée ailleurs dans la partie : elle ne le suivrait pas.
    if (octets[placeEquipe(ou, place) + EQUIPIER.lettre] !== SANS_LETTRE) return "lettre";
    // Comme au PC du jeu : il faut garder un Pokémon capable de se battre.
    const autres = Array.from({ length: nombre }, (_, i) => i).filter((i) => i !== place);
    if (!autres.some((i) => peutSeBattre(octets, placeEquipe(ou, i)))) return "dernier";
    octets.copyWithin(placeEquipe(ou, place), placeEquipe(ou, place + 1), placeEquipe(ou, nombre));
    octets.fill(0, placeEquipe(ou, nombre - 1), placeEquipe(ou, nombre));
    octets[ou[PARTIE] + equipe.nombre] = nombre - 1;
    resommer(octets, ou, PARTIE);
    return null;
  }

  /**
   * Enlève ces Pokémon et rend une nouvelle sauvegarde, avec le même bilan que l'outil de la banque.
   * « boite » null : l'équipe. « octets » : null si rien n'est enlevé ou si la sauvegarde n'est pas sûre.
   */
  function retirer(source, partants) {
    const ou = derniere(source);
    if (!ou) return { octets: null, poses: [] };
    const octets = Buffer.from(source);
    const pc = lirePc(source, ou);
    // De la fin vers le début : retirer un Pokémon de l'équipe avance ceux qui le suivent.
    const poses = [...partants]
      .sort((a, b) => b.place - a.place)
      .map((partant) => {
        const { id, boite, place } = partant;
        const refus = boite === null ? retirerDeLEquipe(octets, ou, partant) : retirerDeLaBoite(pc, partant);
        return { id, refus, boite, place };
      });
    if (!poses.some((pose) => !pose.refus)) return { octets: null, poses };
    ecrirePc(octets, ou, pc);
    return { octets, poses };
  }

  /** Relit une sauvegarde écrite : il ne manque que ceux qui sont partis, et rien d'autre n'a changé. */
  function estBienRetire(avant, apres, poses) {
    const ou = derniere(avant);
    const relue = derniere(apres);
    if (!ou || !relue || ou.join() !== relue.join()) return false;
    const partis = poses.filter(({ refus }) => !refus);
    const attendue = Buffer.from(avant);
    const pc = lirePc(avant, ou);
    for (const { boite, place } of partis)
      if (boite !== null) pc.fill(0, placeDans(boite, place), placeDans(boite, place) + POKEMON);
    const deLEquipe = new Set(partis.filter(({ boite }) => boite === null).map(({ place }) => place));
    const nombre = nombreEquipe(avant, ou);
    const restants = Array.from({ length: nombre }, (_, i) => i).filter((i) => !deLEquipe.has(i));
    if (deLEquipe.size) {
      attendue.fill(0, placeEquipe(ou, 0), placeEquipe(ou, nombre));
      restants.forEach((i, rang) =>
        avant.copy(attendue, placeEquipe(ou, rang), placeEquipe(ou, i), placeEquipe(ou, i + 1)),
      );
      attendue[ou[PARTIE] + equipe.nombre] = restants.length;
      resommer(attendue, ou, PARTIE);
    }
    ecrirePc(attendue, ou, pc);
    return attendue.equals(apres);
  }

  return { ouvrir, fermer, lire, decrire, poser, estIntacte, retirer, estBienRetire };
}

module.exports = {
  inclement: pour(INCLEMENT),
  soulgold: pour(SOULGOLD),
  wishes: pour(WISHES),
  radical: pour(RADICAL),
};
