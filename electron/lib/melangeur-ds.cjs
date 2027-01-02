// Randomizer des jeux DS modifiés qu'UPR FVX ne sait pas lire : ceux qui ajoutent des Pokémon, des
// attaques ou le type Fée, en gardant les formats de Noir 2. Chaque jeu est décrit dans hacks.json.
const crypto = require("crypto");
const { fichier, narc, textes } = require("./rom-ds.cjs");
const { Souci } = require("./util.cjs");
const HACKS = require("./hacks.json");

const MODES = ["origine", "proche", "hasard"];
const DEFAUTS = { sauvages: "proche", dresseurs: "proche", legendaires: false };

/** Une saison de rencontres : 8 octets de taux, puis 56 places de 4 octets. */
const SAISON = 232;
const PLACES = 56;
const SANS_OEUF = 15;
/** Assez de choix pour que deux runs ne se ressemblent pas. */
const CHOIX_MIN = 12;

const profil = (rom) => HACKS[rom.toString("latin1", 0x0c, 0x10)] ?? null;

/** Hasard reproductible : la même seed donne la même partie. Rend un entier de 0 à n - 1. */
function des(seed) {
  let etat = crypto.createHash("sha256").update(String(seed)).digest().readUInt32LE(0);
  return (n) => {
    etat = (etat + 0x6d2b79f5) >>> 0;
    let x = Math.imul(etat ^ (etat >>> 15), etat | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return Math.floor((((x ^ (x >>> 14)) >>> 0) / 2 ** 32) * n);
  };
}

function lireEspeces(hack, archive) {
  const noms = textes(archive("textes")[hack.noms]);
  const fiches = archive("pokemon");
  const apprentissage = archive("apprentissage");
  const especes = new Map();
  for (const [premier, dernier] of hack.especes)
    for (let numero = premier; numero <= dernier; numero++) {
      const fiche = fiches[numero];
      const total = fiche.subarray(0, 6).reduce((a, b) => a + b, 0);
      const attaques = [];
      const l = apprentissage[numero];
      for (let i = 0; i + 4 <= l.length && l.readUInt16LE(i) !== 0xffff; i += 4)
        attaques.push({ id: l.readUInt16LE(i), niveau: l.readUInt16LE(i + 2) });
      especes.set(numero, {
        numero,
        nom: noms[numero],
        total,
        // Le jeu n'a pas de liste de légendaires. Ultra-Chimères et Paradoxes forts en font partie.
        legendaire: fiche[22] === SANS_OEUF && total >= 570,
        talents: [...fiche.subarray(24, 27)],
        attaques,
      });
    }
  return especes;
}

/** « proche » : un total de statistiques voisin, et un légendaire contre un légendaire. */
function tireur(especes, mode, legendaires, de) {
  const toutes = [...especes.values()];
  const permises = toutes.filter((e) => legendaires || !e.legendaire);
  const proches = new Map();
  const voisines = (e) => {
    if (!proches.has(e.numero)) {
      const groupe = toutes.filter((x) => x.legendaire === e.legendaire && x !== e);
      let choix = [];
      for (let ecart = 0.05; choix.length < Math.min(CHOIX_MIN, groupe.length); ecart += 0.05)
        choix = groupe.filter((x) => Math.abs(x.total - e.total) <= e.total * ecart);
      proches.set(e.numero, choix);
    }
    return proches.get(e.numero);
  };
  return (numero, pris = new Set()) => {
    const choix = mode === "proche" ? voisines(especes.get(numero)) : permises;
    const libres = choix.filter((x) => !pris.has(x.numero));
    const parmi = libres.length ? libres : choix;
    return parmi[de(parmi.length)];
  };
}

/** Dans une même zone, un Pokémon est toujours remplacé par le même : ses taux restent ceux du jeu. */
function melangerSauvages(zones, especes, tirer) {
  const journal = [];
  zones.forEach((zone, numero) => {
    const remplace = new Map();
    const pris = new Set();
    for (let saison = 0; saison + SAISON <= zone.length; saison += SAISON)
      for (let i = 0; i < PLACES; i++) {
        const place = saison + 8 + i * 4;
        // 11 bits d'espèce, 5 bits de forme. La forme repart à zéro : la nouvelle espèce n'a pas les mêmes.
        const ancienne = zone.readUInt16LE(place) & 0x7ff;
        if (!especes.has(ancienne)) continue;
        if (!remplace.has(ancienne)) {
          const nouvelle = tirer(ancienne, pris);
          remplace.set(ancienne, nouvelle);
          pris.add(nouvelle.numero);
        }
        zone.writeUInt16LE(remplace.get(ancienne).numero, place);
      }
    if (remplace.size)
      journal.push(
        `Zone ${numero} : ` + [...remplace].map(([a, b]) => `${especes.get(a).nom} > ${b.nom}`).join(", "),
      );
  });
  return journal;
}

/** Les quatre dernières attaques apprises à ce niveau, comme un Pokémon sauvage. */
function attaquesA(espece, niveau) {
  const connues = [...new Set(espece.attaques.filter((a) => a.niveau <= niveau).map((a) => a.id))];
  return connues.length ? connues.slice(-4) : espece.attaques.slice(0, 1).map((a) => a.id);
}

/** Niveaux et objets restent ceux du jeu : la difficulté voulue par l'auteur est gardée. */
function melangerDresseurs(dresseurs, equipes, especes, tirer) {
  const journal = [];
  dresseurs.forEach((dresseur, numero) => {
    if (dresseur.length < 4) return;
    const avecAttaques = dresseur[0] & 1;
    const avecObjet = dresseur[0] & 2;
    const taille = 8 + (avecObjet ? 2 : 0) + (avecAttaques ? 8 : 0);
    const equipe = equipes[numero];
    const pris = new Set();
    const noms = [];
    for (let i = 0; i < dresseur[3]; i++) {
      const pokemon = equipe.subarray(i * taille, (i + 1) * taille);
      if (pokemon.length < taille) throw new Souci("La ROM est abîmée : une équipe est incomplète.");
      const ancienne = pokemon.readUInt16LE(4);
      if (!especes.has(ancienne)) continue;
      const nouvelle = tirer(ancienne, pris);
      pris.add(nouvelle.numero);
      const niveau = pokemon.readUInt16LE(2);
      pokemon.writeUInt16LE(nouvelle.numero, 4);
      pokemon.writeUInt16LE(0, 6);
      // Les quatre bits du haut disent quel talent prendre, à partir de 1. L'espèce n'a pas toujours les trois.
      const talent = pokemon[1] >> 4;
      if (talent > 1 && !nouvelle.talents[talent - 1]) pokemon[1] = (pokemon[1] & 0x0f) | 0x10;
      if (avecAttaques) {
        const attaques = attaquesA(nouvelle, niveau);
        for (let k = 0; k < 4; k++) pokemon.writeUInt16LE(attaques[k] ?? 0, taille - 8 + k * 2);
      }
      noms.push(`${especes.get(ancienne).nom} > ${nouvelle.nom} N.${niveau}`);
    }
    if (noms.length) journal.push(`Dresseur ${numero} : ${noms.join(", ")}`);
  });
  return journal;
}

/**
 * Mélange la ROM dans son tampon. Rend le profil du jeu et le journal, qui dévoile toute la partie.
 * @param {Buffer} rom
 */
function melanger(rom, { seed, ...choisies }) {
  const hack = profil(rom);
  if (!hack) throw new Souci("Ce jeu modifié n'est pas encore pris en charge.");
  const options = { ...DEFAUTS, ...choisies };
  for (const cle of ["sauvages", "dresseurs"])
    if (!MODES.includes(options[cle])) throw new Souci("Ce réglage n'existe pas.");
  const archive = (nom) => narc(fichier(rom, hack.fichiers[nom]));
  const especes = lireEspeces(hack, archive);
  const journal = [`${hack.nom}, seed ${seed}`, JSON.stringify(options)];
  // Un hasard par sujet : changer un réglage ne change pas l'autre moitié de la partie.
  const pour = (sujet) => tireur(especes, options[sujet], options.legendaires, des(`${seed}:${sujet}`));
  if (options.sauvages !== "origine")
    journal.push(...melangerSauvages(archive("rencontres"), especes, pour("sauvages")));
  if (options.dresseurs !== "origine")
    journal.push(...melangerDresseurs(archive("dresseurs"), archive("equipes"), especes, pour("dresseurs")));
  return { hack, journal };
}

module.exports = { HACKS, MODES, DEFAUTS, profil, lireEspeces, melanger };
