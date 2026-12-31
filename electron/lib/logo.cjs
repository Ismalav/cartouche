// Le logo d'un jeu, tiré de la ROM du joueur : bannière du menu de la console pour la 3DS, écran-titre
// pour la DS. Rien n'est livré avec l'appli.
const fs = require("fs");
const { Rom } = require("./romfs.cjs");
const { image } = require("./modele/textures.cjs");
const { png } = require("./rendu.cjs");
/**
 * Blocs de la bannière (CBMD) : 0 est commun, les autres remplacent ses images selon la région et la
 * langue.
 */
const BLOCS = { fr: [2, 11], en: [1, 10] };

function lz(source, options) {
  const t = source.readUInt32LE(options) >>> 8;
  const sortie = Buffer.alloc(t);
  let i = options + 4;
  let ecrit = 0;
  while (ecrit < t) {
    const drapeaux = source[i++];
    for (let k = 7; k >= 0 && ecrit < t; k--) {
      if (!((drapeaux >> k) & 1)) {
        sortie[ecrit++] = source[i++];
        continue;
      }
      const octet = source[i++];
      const haut = octet >> 4;
      let longueur;
      let recul;
      if (source[options] === 0x10) {
        longueur = haut + 3;
        recul = ((octet & 15) << 8) | source[i++];
      } else if (haut === 0) {
        longueur = (((octet & 15) << 4) | (source[i] >> 4)) + 0x11;
        recul = ((source[i] & 15) << 8) | source[i + 1];
        i += 2;
      } else if (haut === 1) {
        longueur = (((octet & 15) << 12) | (source[i] << 4) | (source[i + 1] >> 4)) + 0x111;
        recul = ((source[i + 1] & 15) << 8) | source[i + 2];
        i += 3;
      } else {
        longueur = haut + 1;
        recul = ((octet & 15) << 8) | source[i++];
      }
      for (recul++; longueur && ecrit < t; longueur--, ecrit++) sortie[ecrit] = sortie[ecrit - recul];
    }
  }
  return sortie;
}

function textures(bcwav) {
  const trouvees = {};
  for (let place = 0; (place = bcwav.indexOf("TXOB", place, "latin1")) >= 0; place += 4) {
    const u32 = (o) => bcwav.readUInt32LE(place + o);
    const n = place + 8 + u32(8);
    const nom = bcwav.toString("latin1", n, bcwav.indexOf(0, n));
    const dimensions = u32(0x38);
    const nomTexture = u32(0x3c);
    const debut = place + 0x44 + u32(0x44);
    if (
      nomTexture > 0 &&
      dimensions > 0 &&
      nomTexture <= 1024 &&
      dimensions <= 1024 &&
      debut + u32(0x40) <= bcwav.length
    )
      trouvees[nom] = {
        l: nomTexture,
        h: dimensions,
        format: u32(0x30),
        octets: bcwav.subarray(debut, debut + u32(0x40)),
      };
  }
  return trouvees;
}

function lireBanniere(chemin) {
  const rom = new Rom(chemin);
  const exefs = rom.ncch + rom.lire(rom.ncch + 0x1a0, 4).readUInt32LE() * 512;
  const tete = rom.lire(exefs, 0x200);
  for (let i = 0; i < 10; i++)
    if (tete.toString("latin1", i * 16, i * 16 + 8).replace(/\0/g, "") === "banner")
      return rom.lire(exefs + 0x200 + tete.readUInt32LE(i * 16 + 8), tete.readUInt32LE(i * 16 + 12));
  return null;
}

function recadrer({ l: largeur, h: hauteur, px: pixels }) {
  let gauche = largeur;
  let droite = -1;
  let haut = hauteur;
  let bas = -1;
  for (let y = 0; y < hauteur; y++)
    for (let x = 0; x < largeur; x++)
      if (pixels[(y * largeur + x) * 4 + 3] > 24) {
        if (x < gauche) gauche = x;
        if (x > droite) droite = x;
        if (y < haut) haut = y;
        if (y > bas) bas = y;
      }
  if (droite < 0) return null;
  const nouvelleLargeur = droite - gauche + 1;
  const nouvelleHauteur = bas - haut + 1;
  const recadre = Buffer.alloc(nouvelleLargeur * nouvelleHauteur * 4);
  for (let y = 0; y < nouvelleHauteur; y++)
    Buffer.from(pixels.buffer, pixels.byteOffset, pixels.length).copy(
      recadre,
      y * nouvelleLargeur * 4,
      ((haut + y) * largeur + gauche) * 4,
      ((haut + y) * largeur + gauche + nouvelleLargeur) * 4,
    );
  return { l: nouvelleLargeur, h: nouvelleHauteur, px: recadre };
}

/**
 * Les rectangles sur lesquels la bannière affiche une image entière, dans l'ordre du modèle. Ils donnent
 * les vraies proportions : l'image de X et Y est stockée deux fois trop étroite.
 */
function rectangles(donnees) {
  const trouves = [];
  const u32 = (o) => (o >= 0 && o + 4 <= donnees.length ? donnees.readUInt32LE(o) : 0);
  for (let place = 0; place + 0x40 < donnees.length; place += 4) {
    if (u32(place) !== 0x40000002) continue;
    const taille = u32(place + 0x14);
    const debut = place + 0x18 + u32(place + 0x18);
    const pas = u32(place + 0x24);
    const nombre = u32(place + 0x28);
    const liste = place + 0x2c + u32(place + 0x2c);
    if (!pas || pas > 64 || taille !== pas * 4 || nombre > 8 || debut + taille > donnees.length) continue;
    const champs = {};
    for (let rang = 0; rang < nombre; rang++) {
      const enfant = liste + rang * 4 + u32(liste + rang * 4);
      if (u32(enfant + 0x24) !== 0x1406 || enfant + 0x34 > donnees.length) continue;
      champs[u32(enfant + 4)] = [0, 1, 2, 3].map((i) =>
        [0, 4].map(
          (q) =>
            donnees.readFloatLE(debut + i * pas + u32(enfant + 0x30) + q) *
            donnees.readFloatLE(enfant + 0x2c),
        ),
      );
    }
    if (
      !champs[0] ||
      !champs[4] ||
      champs[4].flat().some((v) => Math.min(Math.abs(v), Math.abs(v - 1)) > 0.02)
    )
      continue;
    const [x, y] = [0, 1].map((k) => champs[0].map((p) => p[k]));
    trouves.push({
      x: Math.min(...x),
      y: Math.min(...y),
      l: Math.max(...x) - Math.min(...x),
      h: Math.max(...y) - Math.min(...y),
    });
  }
  return trouves;
}

/**
 * Dessine chaque image sur son rectangle, la première au-dessus. Moyenne des quatre points voisins, pour
 * des bords nets et sans dents.
 */
function assembler(pieces) {
  const xMin = Math.min(...pieces.map((e) => e.r.x));
  const haut = Math.max(...pieces.map((e) => e.r.y + e.r.h));
  const echelle = Math.max(...pieces.flatMap((e) => [e.i.l / e.r.l, e.i.h / e.r.h]));
  const largeur = Math.ceil((Math.max(...pieces.map((e) => e.r.x + e.r.l)) - xMin) * echelle);
  const hauteur = Math.ceil((haut - Math.min(...pieces.map((e) => e.r.y))) * echelle);
  const pixels = Buffer.alloc(largeur * hauteur * 4);
  for (const { i, r: zone } of [...pieces].reverse())
    for (let y = 0; y < hauteur; y++)
      for (let x = 0; x < largeur; x++) {
        const u32 = (((x + 0.5) / echelle + xMin - zone.x) / zone.l) * i.l - 0.5;
        const indice = (((y + 0.5) / echelle - haut + zone.y + zone.h) / zone.h) * i.h - 0.5;
        if (u32 < -0.5 || indice < -0.5 || u32 > i.l - 0.5 || indice > i.h - 0.5) continue;
        const cumul = [0, 0, 0, 0];
        const octet = Math.floor(u32);
        const octets = Math.floor(indice);
        for (const [colonne, ligne, part] of [
          [octet, octets, (octet + 1 - u32) * (octets + 1 - indice)],
          [octet + 1, octets, (u32 - octet) * (octets + 1 - indice)],
          [octet, octets + 1, (octet + 1 - u32) * (indice - octets)],
          [octet + 1, octets + 1, (u32 - octet) * (indice - octets)],
        ]) {
          if (colonne < 0 || ligne < 0 || colonne >= i.l || ligne >= i.h) continue;
          const source = (ligne * i.l + colonne) * 4;
          const poids = (part * i.px[source + 3]) / 255;
          cumul[3] += poids;
          for (let q = 0; q < 3; q++) cumul[q] += poids * i.px[source + q];
        }
        const cible = (y * largeur + x) * 4;
        const sous = (pixels[cible + 3] / 255) * (1 - cumul[3]);
        const t = cumul[3] + sous;
        if (!t) continue;
        for (let q = 0; q < 3; q++)
          pixels[cible + q] = Math.min(255, (cumul[q] + pixels[cible + q] * sous) / t);
        pixels[cible + 3] = Math.round(t * 255);
      }
  return { l: largeur, h: hauteur, px: pixels };
}

/** @returns {Buffer | null} un PNG, ou null si la bannière ne ressemble pas à celles qu'on connaît. */
function de3ds(chemin, langue) {
  const banniere = lireBanniere(chemin);
  if (banniere?.toString("latin1", 0, 4) !== "CBMD") return null;
  const bloc = (k) => {
    const o = banniere.readUInt32LE(8 + k * 4);
    return o && o < banniere.length && banniere[o] === 0x11 ? lz(banniere, o) : null;
  };
  const commun = bloc(0);
  const sien = BLOCS[langue].map(bloc).find(Boolean);
  if (!commun) return null;
  const t = { ...textures(commun), ...(sien && textures(sien)) };
  const lire = (n) => t[n] && image(t[n].octets, t[n].l, t[n].h, t[n].format);
  const premiere = lire("COMMON1") ?? lire("COMMON");
  const deux = lire("COMMON2");
  if (!premiere) return null;
  // Ultra-Soleil : la deuxième image n'est que la transparence de la première. Rubis Oméga : c'est la
  // suite du titre.
  if (deux && t.COMMON2.format === 8) {
    if (deux.px.length !== premiere.px.length) return null;
    for (let i = 3; i < premiere.px.length; i += 4) premiere.px[i] = deux.px[i];
  }
  const lues = [premiere, ...(deux && t.COMMON2.format !== 8 ? [deux] : [])];
  const zones = rectangles(commun);
  if (zones.length < lues.length) return null;
  // Une image pleine d'un bord à l'autre est un décor, pas un logo.
  if (lues.some((x) => x.px[3] > 250 && x.px[x.px.length - 1] > 250)) return null;
  const fini = recadrer(assembler(lues.map((i, k) => ({ i, r: zones[k] }))));
  return fini && png(fini);
}

/** Lit seulement les fichiers demandés dans une ROM de DS. */
function ouvrirDs(chemin, faire) {
  const descripteur = fs.openSync(chemin, "r");
  const lire = (place, taille) => {
    const octets = Buffer.alloc(taille);
    fs.readSync(descripteur, octets, 0, taille, place);
    return octets;
  };
  try {
    const entete = lire(0, 0x50);
    const noms = lire(entete.readUInt32LE(0x40), entete.readUInt32LE(0x44));
    const places = lire(entete.readUInt32LE(0x48), entete.readUInt32LE(0x4c));
    const fichiers = {};
    (function dossier(i, debut) {
      let placeNom = noms.readUInt32LE(i * 8);
      let numero = noms.readUInt16LE(i * 8 + 4);
      while (noms[placeNom]) {
        const longueur = noms[placeNom] & 127;
        const sous = noms[placeNom] & 128;
        const nom = debut + noms.toString("latin1", placeNom + 1, placeNom + 1 + longueur);
        placeNom += 1 + longueur;
        if (sous) {
          dossier(noms.readUInt16LE(placeNom) & 0xfff, nom + "/");
          placeNom += 2;
        } else fichiers[nom] = numero++;
      }
    })(0, "");
    return faire(Object.keys(fichiers), (nom) => {
      const i = fichiers[nom] * 8;
      const a = places.readUInt32LE(i);
      return lire(a, places.readUInt32LE(i + 4) - a);
    });
  } finally {
    fs.closeSync(descripteur);
  }
}

function narc(archive) {
  if (archive.toString("latin1", 0, 4) !== "NARC") return [];
  const nombre = archive.readUInt32LE(0x18);
  let place = 0x10 + archive.readUInt32LE(0x14);
  place += archive.readUInt32LE(place + 4) + 8;
  return Array.from({ length: nombre }, (_, i) => {
    const f = archive.subarray(
      place + archive.readUInt32LE(0x1c + i * 8),
      place + archive.readUInt32LE(0x20 + i * 8),
    );
    return (f[0] === 0x10 || f[0] === 0x11) && f.length > 8 ? lz(f, 0) : f;
  });
}

const genre = (b) => b.toString("latin1", 0, 4);

/**
 * Une image en 256 couleurs : les carreaux dans l'ordre, ou placés par un plan. La couleur 0 est
 * transparente.
 */
function carreaux(dessin, couleurs, plan) {
  const g = dessin.indexOf("RAHC");
  const points = dessin.subarray(g + 0x20, g + 0x20 + dessin.readUInt32LE(g + 0x18));
  const palette = couleurs.subarray(couleurs.indexOf("TTLP") + 0x18);
  const debutPlan = plan ? plan.indexOf("NRCS") : 0;
  const lire = plan ? (i) => plan.readUInt16LE(debutPlan + 0x14 + i * 2) : (i) => i;
  const nombre = plan ? plan.readUInt32LE(debutPlan + 0x10) >> 1 : points.length >> 6;
  const largeur = 256;
  const hauteur = Math.ceil(nombre / 32) * 8;
  const pixels = Buffer.alloc(largeur * hauteur * 4);
  for (let i = 0; i < nombre; i++) {
    const entree = lire(i);
    const t = entree & 1023;
    for (let point = 0; point < 64; point++) {
      const indice = points[t * 64 + point];
      if (!indice || indice * 2 + 2 > palette.length) continue;
      const x = point & 7;
      const y = point >> 3;
      const cible =
        (((i >> 5) * 8 + (plan && entree & 2048 ? 7 - y : y)) * largeur +
          (i & 31) * 8 +
          (plan && entree & 1024 ? 7 - x : x)) *
        4;
      const couleur = palette.readUInt16LE(indice * 2);
      pixels[cible] = ((couleur & 31) * 255) / 31;
      pixels[cible + 1] = (((couleur >> 5) & 31) * 255) / 31;
      pixels[cible + 2] = (((couleur >> 10) & 31) * 255) / 31;
      pixels[cible + 3] = 255;
    }
  }
  return { l: largeur, h: hauteur, px: pixels };
}

/**
 * Les logos occidentaux ont tous « Pokémon » en jaune cerclé de bleu : sans ces deux couleurs, ce n'est
 * pas le logo.
 */
function resemble(dessin) {
  return note(dessin) > 0;
}

/** 0 : ce n'est pas le logo. Plus la note est haute, plus le jaune et le bleu dominent. */
function note({ px: pixels }) {
  let total = 0;
  let jaune = 0;
  let bleu = 0;
  for (let i = 0; i < pixels.length; i += 4)
    if (pixels[i + 3]) {
      const [rouge, vert, teinteBleue] = [pixels[i], pixels[i + 1], pixels[i + 2]];
      total++;
      if (rouge > 200 && vert > 140 && teinteBleue < 110) jaune++;
      else if (teinteBleue > 90 && rouge < 110 && teinteBleue > vert + 15) bleu++;
    }
  return total > 4000 && total < 40000 && jaune > total * 0.12 && bleu > total * 0.06
    ? (jaune + bleu) / total
    : 0;
}

/**
 * @returns {Buffer | null} Vérifié sur Platine, Noir et Noir 2. Un autre jeu garde son nom écrit si
 * l'image ne ressemble pas à un logo.
 */
function deDs(chemin) {
  return ouvrirDs(chemin, (noms, lire) => {
    const essais = [];
    if (noms.includes("a/0/2/6")) {
      const fichiers = narc(lire("a/0/2/6"));
      if (
        fichiers.length > 2 &&
        genre(fichiers[0]) === "RGCN" &&
        genre(fichiers[1]) === "RCSN" &&
        genre(fichiers[2]) === "RLCN"
      )
        essais.push([fichiers[0], fichiers[2], fichiers[1]]);
    }
    for (const n of noms.filter((x) => x.endsWith("titledemo.narc"))) {
      const fichiers = narc(lire(n));
      const couleurs = fichiers.filter((x) => genre(x) === "RLCN");
      for (const fichier of fichiers)
        if (genre(fichier) === "RGCN" && fichier.readUInt32LE(fichier.indexOf("RAHC") + 0xc) === 4)
          for (const c of couleurs) essais.push([fichier, c, null]);
    }
    for (const e of essais) {
      const i = carreaux(...e);
      if (!resemble(i)) continue;
      const r = recadrer(i);
      if (r) return png(r);
    }
    return null;
  });
}

/** Compression LZ77 de la GBA. Rend les données et la place qui suit, ou null si ce n'en est pas. */
function lz77(rom, place, tailles) {
  if (rom[place] !== 0x10) return null;
  const taille = rom.readUIntLE(place + 1, 3);
  if (!tailles.includes(taille)) return null;
  const sortie = Buffer.alloc(taille);
  let lu = place + 4;
  for (let i = 0; i < taille;) {
    const drapeaux = rom[lu++];
    for (let bit = 0x80; bit && i < taille; bit >>= 1) {
      if (lu + 1 >= rom.length) return null;
      if (!(drapeaux & bit)) {
        sortie[i++] = rom[lu++];
        continue;
      }
      const recul = (((rom[lu] & 15) << 8) | rom[lu + 1]) + 1;
      if (recul > i) return null;
      for (let k = (rom[lu] >> 4) + 3; k && i < taille; k--, i++) sortie[i] = sortie[i - recul];
      lu += 2;
    }
  }
  return { d: sortie, fin: lu };
}

/** Le plan dit quel carreau va où : un octet par place, ou deux avec les retournements. */
function poser(tuiles, couleurs, plan) {
  const court = plan.length === 0x400;
  const largeur = 256;
  const hauteur = (plan.length / (court ? 1 : 2) / 32) * 8;
  const pixels = Buffer.alloc(largeur * hauteur * 4);
  for (let carreau = 0; carreau < (largeur * hauteur) / 64; carreau++) {
    const entree = court ? plan[carreau] : plan.readUInt16LE(carreau * 2);
    const t = (court ? entree : entree & 0x3ff) * 64;
    if (t + 64 > tuiles.length) continue;
    for (let i = 0; i < 64; i++) {
      const x = !court && entree & 0x400 ? 7 - (i & 7) : i & 7;
      const y = !court && entree & 0x800 ? 7 - (i >> 3) : i >> 3;
      const indice = tuiles[t + y * 8 + x];
      if (!indice) continue;
      const couleur = couleurs.readUInt16LE(indice * 2);
      const cible = (((carreau >> 5) * 8 + (i >> 3)) * largeur + (carreau & 31) * 8 + (i & 7)) * 4;
      for (let j = 0; j < 3; j++) pixels[cible + j] = Math.round((((couleur >> (j * 5)) & 31) * 255) / 31);
      pixels[cible + 3] = 255;
    }
  }
  return { l: largeur, h: hauteur, px: pixels };
}

/** Une image dont les couleurs ne sont pas les bonnes est pleine de sauts d'un point à l'autre. */
function sauts({ l: largeur, px: pixels }) {
  let total = 0;
  let somme = 0;
  for (let place = 4; place < pixels.length; place += 4) {
    if (!pixels[place + 3] || !pixels[place - 1] || (place / 4) % largeur === 0) continue;
    total++;
    for (let j = 0; j < 3; j++) somme += Math.abs(pixels[place + j] - pixels[place + j - 4]);
  }
  return somme / total;
}

/** Le plan du logo suit ses carreaux. Il se sert de presque tous, et d'eux seuls. */
function planDe(rom, debut) {
  let vus = 128;
  let plan = null;
  for (let p = (debut + 3) & ~3; p < debut + 0x6000 && p + 4 < rom.length; p += 4) {
    const x = lz77(rom, p, [0x400, 0x500, 0x800]);
    if (!x) continue;
    const court = x.d.length === 0x400;
    const places = Array.from({ length: court ? 0x400 : x.d.length / 2 }, (_, i) =>
      court ? x.d[i] : x.d.readUInt16LE(i * 2),
    );
    const n = new Set(places).size;
    if (n > vus && places.every((e) => e < 256)) [vus, plan] = [n, x.d];
  }
  return plan;
}

/** « Version Émeraude » : deux dessins de 64 × 32 côte à côte, sous le logo comme à l'écran-titre. */
function ajouterVersion(logo, rom, debut, couleurs) {
  const x = lz77(rom, (debut + 3) & ~3, [0x1000]);
  if (!logo || !x || x.d.some((e) => e > 15)) return null;
  const hauteur = logo.h - 6 + 32;
  const pixels = Buffer.alloc(logo.l * hauteur * 4);
  logo.px.copy(pixels);
  const gauche = Math.round((logo.l - 128) / 2);
  x.d.forEach((indice, rang) => {
    if (!indice) return;
    const carreau = rang >> 6;
    const i = rang & 63;
    const couleur = rom.readUInt16LE(couleurs + indice * 2);
    const cible =
      ((logo.h - 6 + ((carreau % 32) >> 3) * 8 + (i >> 3)) * logo.l +
        gauche +
        (carreau >> 5) * 64 +
        (carreau & 7) * 8 +
        (i & 7)) *
      4;
    for (let j = 0; j < 3; j++) pixels[cible + j] = Math.round((((couleur >> (j * 5)) & 31) * 255) / 31);
    pixels[cible + 3] = 255;
  });
  return recadrer({ l: logo.l, h: hauteur, px: pixels });
}

/**
 * L'écran-titre des jeux GBA : 256 carreaux en 256 couleurs, leurs couleurs un peu avant, leur plan un peu après. Leur place change
 * avec le jeu et la langue, mais ces morceaux se suivent toujours.
 * @returns {Buffer | null} Vérifié sur Émeraude et Rouge Feu.
 */
function deGba(chemin) {
  const rom = fs.readFileSync(chemin);
  for (let adresse = rom.indexOf(0x10); adresse >= 0; adresse = rom.indexOf(0x10, adresse + 1)) {
    if (adresse & 3 || adresse < 0x800) continue;
    const tuiles = lz77(rom, adresse, [0x4000]);
    if (!tuiles) continue;
    const max = tuiles.d.reduce((x, y) => Math.max(x, y), 0);
    const plan = max >= 176 && max <= 224 && planDe(rom, tuiles.fin);
    if (!plan) continue;
    let mieux = null;
    let peu = 150;
    let place = 0;
    for (
      let adressePalette = (adresse - (max + 1) * 2) & ~3;
      adressePalette >= adresse - 0x700;
      adressePalette -= 4
    ) {
      const i = poser(tuiles.d, rom.subarray(adressePalette, adressePalette + 512), plan);
      if (!resemble(i)) continue;
      const n = sauts(i);
      if (n < peu) [peu, mieux, place] = [n, i, adressePalette];
    }
    if (!mieux) continue;
    // Rouge Feu et Vert Feuille ont leur nom dans le logo. Pour les autres, sans lui, mieux vaut garder
    // le nom écrit.
    const complet = /^BP[RG]/.test(rom.toString("latin1", 0xac, 0xb0))
      ? recadrer(mieux)
      : ajouterVersion(recadrer(mieux), rom, tuiles.fin, place + 0x1e0);
    return complet && png(complet);
  }
  return null;
}

module.exports = { de3ds, deDs, deGba, carreaux, resemble, recadrer, lz77, narc, ouvrirDs };
