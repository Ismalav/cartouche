// Noms des objets et des natures, et ce que soigne chaque objet : tout est lu dans la ROM du joueur.
// Aussi, la poche des soins et celle des baies en mémoire.
const fs = require("fs");
const path = require("path");
const rpc = require("./rpc.cjs");

/** Archives des textes français puis anglais, archive des objets. */
const PLACES = {
  xy: ["a/0/7/5", "a/0/7/4", "a/2/2/0"],
  oras: ["a/0/7/4", "a/0/7/3", "a/1/9/7"],
  sm: ["a/0/3/3", "a/0/3/2", "a/0/1/9"],
  usum: ["a/0/3/3", "a/0/3/2", "a/0/1/9"],
};

/** Textes des générations 6 et 7 : chaque ligne a sa propre clé. */
function textes(octets) {
  const section = octets.readUInt32LE(12);
  return Array.from({ length: octets.readUInt16LE(2) }, (_, i) => {
    const debut = section + octets.readInt32LE(section + 4 + i * 8);
    const longueur = octets.readUInt16LE(section + 8 + i * 8);
    let cle = (0x7c89 + i * 0x2983) & 0xffff;
    let texte = "";
    for (let j = 0; j < longueur; j++) {
      const lettre = octets.readUInt16LE(debut + j * 2) ^ cle;
      cle = ((cle << 3) | (cle >>> 13)) & 0xffff;
      if (!lettre) break;
      texte += String.fromCharCode(lettre);
    }
    return texte;
  });
}

/**
 * Octets d'un objet : états soignés, ranime ou non, PV rendus (255 = tout, 254 = la moitié, 253 = un
 * quart).
 */
const ETATS = 0x10;
const RANIME = 0x12;
const PLACE_PV = 0x1c;
const SOIN = 0x15;

function lire(rom, famille) {
  const [fr, anglais, objets] = PLACES[famille];
  const nomsFr = rom.garc(fr);
  const nomsEn = rom.garc(anglais);
  const fiches = rom.garc(objets);
  let io = -1;
  let na = -1;
  for (let i = 0; i < nomsFr.n && (io < 0 || na < 0); i++) {
    let t;
    try {
      t = textes(nomsFr.fichier(i));
    } catch {
      continue;
    }
    if (io < 0 && t[17] === "Potion" && t.length > 600) io = i;
    if (na < 0 && t[0] === "Hardi" && t.length < 60) na = i;
  }
  if (io < 0 || na < 0) throw new Error("Textes des objets absents");
  const [nf, ne, naf, nae] = [
    textes(nomsFr.fichier(io)),
    textes(nomsEn.fichier(io)),
    textes(nomsFr.fichier(na)),
    textes(nomsEn.fichier(na)),
  ];
  const soins = {};
  // Seulement les poches des soins et des baies : ailleurs, ces octets ont un autre sens.
  for (const i of [...Array(38).keys()].slice(17).concat(
    [42, 43, 54, 134, 504, 591, 708, 709, 852],
    Array.from({ length: 64 }, (_, k) => 149 + k),
  )) {
    const fiche = fiches.fichier(i);
    if (!fiche || fiche[RANIME] & 1) continue;
    const soin = fiche[SOIN] & 4 ? fiche[PLACE_PV + 1] : 0;
    const etats = fiche[ETATS] & 0x3f;
    if (soin || etats) soins[i] = [soin, etats];
  }
  return {
    objets: nf.map((n, i) => [n, ne[i]]),
    natures: naf.slice(0, 25).map((n, i) => [n, nae[i]]),
    soins,
  };
}

/**
 * Jeux DS et GBA : les noms viennent avec la fiche de la run. Les natures et les effets des objets ne
 * changent pas d'un jeu à l'autre.
 */
const NATURES = [
  ["Hardi", "Hardy"],
  ["Solo", "Lonely"],
  ["Brave", "Brave"],
  ["Rigide", "Adamant"],
  ["Mauvais", "Naughty"],
  ["Assuré", "Bold"],
  ["Docile", "Docile"],
  ["Relax", "Relaxed"],
  ["Malin", "Impish"],
  ["Lâche", "Lax"],
  ["Timide", "Timid"],
  ["Pressé", "Hasty"],
  ["Sérieux", "Serious"],
  ["Jovial", "Jolly"],
  ["Naïf", "Naive"],
  ["Modeste", "Modest"],
  ["Doux", "Mild"],
  ["Discret", "Quiet"],
  ["Pudique", "Bashful"],
  ["Foufou", "Rash"],
  ["Calme", "Calm"],
  ["Gentil", "Gentle"],
  ["Malpoli", "Sassy"],
  ["Prudent", "Careful"],
  ["Bizarre", "Quirky"],
];

const PV_DS = {
  17: 20,
  26: 50,
  25: 200,
  24: 255,
  23: 255,
  30: 50,
  31: 60,
  32: 80,
  33: 100,
  34: 50,
  35: 200,
  43: 20,
  134: 20,
  155: 10,
  158: 253,
};

const ETATS_DS = [18, 19, 20, 21, 22, 23, 27, 36, 42, 54, 149, 150, 151, 152, 153, 157];

/** Sur GBA, les objets ont d'autres numéros. */
const PV_GBA = {
  13: 20,
  19: 255,
  20: 255,
  21: 200,
  22: 50,
  26: 50,
  27: 60,
  28: 80,
  29: 100,
  30: 50,
  31: 200,
  44: 20,
  139: 10,
  142: 30,
};

const ETATS_GBA = [14, 15, 16, 17, 18, 19, 23, 32, 38, 133, 134, 135, 136, 137, 141];

const table = (soin, etats) =>
  Object.fromEntries(
    [...new Set([...Object.keys(soin).map(Number), ...etats])].map((i) => [
      i,
      [soin[i] ?? 0, etats.includes(i) ? 1 : 0],
    ]),
  );

const SOINS = { 3: table(PV_GBA, ETATS_GBA), 4: table(PV_DS, ETATS_DS), 5: table(PV_DS, ETATS_DS) };
const deListe = (noms, generation) => ({
  objets: noms.map((n) => [n, n]),
  natures: NATURES,
  soins: SOINS[generation],
});

function donnees(rom, famille, fichier) {
  try {
    return JSON.parse(fs.readFileSync(fichier, "utf8"));
  } catch {}
  const { Rom } = require("./romfs.cjs");
  const romfs = new Rom(rom);
  try {
    const resultat = lire(romfs, famille);
    fs.mkdirSync(path.dirname(fichier), { recursive: true });
    fs.writeFileSync(fichier, JSON.stringify(resultat));
    return resultat;
  } finally {
    romfs.fermer();
  }
}

/**
 * Poche des soins, suivie de celle des baies. « garde » (génération 7) : cette adresse doit contenir
 * celle de la poche, sinon le sac n'est pas prêt.
 */
const SACS = {
  xy: { ou: 0x8c67ebc, n: 64 + 72 },
  oras: { ou: 0x8c6b5f0, n: 64 + 72 },
  sm: { ou: 0x330d647c, n: 64 + 67, garde: 0x330d6714 },
  usum: { ou: 0x330124a8, n: 60 + 67, garde: 0x3301275c },
};

async function sac(famille) {
  const adresses = SACS[famille];
  if (!adresses) return null;
  if (adresses.garde && (await rpc.lireMemoire(adresses.garde, 4)).readUInt32LE() !== adresses.ou)
    return null;
  const octets = await rpc.lireMemoire(adresses.ou, adresses.n * 4);
  return Array.from({ length: adresses.n }, (_, i) => {
    const v = octets.readUInt32LE(i * 4);
    return adresses.garde ? { id: v & 0x3ff, n: (v >>> 10) & 0x3ff } : { id: v & 0xffff, n: v >>> 16 };
  }).filter((x) => x.id && x.n);
}

/**
 * Ce que le sac peut rendre à un Pokémon qui a « pvMax » PV : aucun objet ne compte pour plus que ses
 * PV.
 */
function compter(contenu, soins, pvMax) {
  const total = { pv: 0, objets: 0, etats: 0 };
  for (const { id, n: nombre } of contenu) {
    const soin = soins[id];
    if (!soin) continue;
    if (soin[0]) {
      total.pv +=
        nombre *
        Math.min(
          pvMax,
          soin[0] === 255
            ? pvMax
            : soin[0] === 254
              ? Math.floor(pvMax / 2)
              : soin[0] === 253
                ? Math.floor(pvMax / 4)
                : soin[0],
        );
      total.objets += nombre;
    }
    if (soin[1]) total.etats += nombre;
  }
  return total;
}

module.exports = { PLACES, deListe, textes, lire, donnees, sac, compter };
