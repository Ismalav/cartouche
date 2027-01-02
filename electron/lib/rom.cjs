// Lecture seule des en-têtes d'une ROM 3DS, DS, GBA ou Game Boy. La ROM n'est jamais ouverte en écriture.
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const crypto = require("crypto");
const familles = require("./familles.cjs");
const { Souci } = require("./util.cjs");
const ROMHACKS = require("./romhacks.json");
const { t } = require("./langue.cjs");

// « famille » : jeux jumeaux, qui partagent leurs fichiers et leurs options.
const JEUX = {
  "0004000000055D00": { cle: "x", nom: "Pokémon X", famille: "xy" },
  "0004000000055E00": { cle: "y", nom: "Pokémon Y", famille: "xy" },
  "000400000011C400": { cle: "rubis-omega", nom: "Pokémon Rubis Oméga", famille: "oras" },
  "000400000011C500": { cle: "saphir-alpha", nom: "Pokémon Saphir Alpha", famille: "oras" },
  "0004000000164800": { cle: "soleil", nom: "Pokémon Soleil", famille: "sm" },
  "0004000000175E00": { cle: "lune", nom: "Pokémon Lune", famille: "sm" },
  "00040000001B5000": { cle: "ultra-soleil", nom: "Pokémon Ultra-Soleil", famille: "usum" },
  "00040000001B5100": { cle: "ultra-lune", nom: "Pokémon Ultra-Lune", famille: "usum" },
};

/** Jeux DS, par les trois premières lettres de leur code. La quatrième est la langue. */
const JEUX_DS = {
  ADA: { cle: "diamant", nom: "Pokémon Diamant", famille: "dp" },
  APA: { cle: "perle", nom: "Pokémon Perle", famille: "dp" },
  CPU: { cle: "platine", nom: "Pokémon Platine", famille: "pt" },
  IPK: { cle: "heartgold", nom: "Pokémon Or HeartGold", famille: "hgss" },
  IPG: { cle: "soulsilver", nom: "Pokémon Argent SoulSilver", famille: "hgss" },
  IRB: { cle: "noir", nom: "Pokémon Noir", famille: "nb" },
  IRA: { cle: "blanc", nom: "Pokémon Blanc", famille: "nb" },
  IRE: { cle: "noir2", nom: "Pokémon Noir 2", famille: "nb2" },
  IRD: { cle: "blanc2", nom: "Pokémon Blanc 2", famille: "nb2" },
  // Un jeu refait par des fans, tiré de Noir 2 : il a son propre code. « hack » : hors des succès.
  IMW: { cle: "boundless-black-2", nom: "Boundless Black 2", famille: "bb2", hack: true },
};

/**
 * Les hacks qui gardent le code de leur jeu d'origine, reconnus à leur empreinte (SHA-256 des 512 premiers
 * octets). Leur sauvegarde est celle du jeu d'origine : « memeSauvegarde ».
 */
const HACKS_DS = {
  "09dc86af4de8cc55486fdefad5dfadf54967b038c8a93f54749fe25a6fab83db": {
    cle: "renegade-platinum",
    nom: "Pokémon Renegade Platinum",
    famille: "rp",
    hack: true,
    memeSauvegarde: true,
  },
  "36475f8a531d09529b5479d98ac6b2329740c464e066925129f4c3b5081fd34d": {
    cle: "blaze-black-2-redux",
    nom: "Pokémon Blaze Black 2 Redux",
    famille: "bz",
    hack: true,
    memeSauvegarde: true,
  },
};

/**
 * Un hack change de disposition à chaque version, sans changer de code : seules celles-ci sont connues.
 * SHA-256 des 512 premiers octets.
 */
const VERSIONS = {
  "boundless-black-2": {
    "89beed4777ee7d71a20d866b921857e5dbe0262190913804c736728e2d6396b1": "1.0.9 FR (RC4)",
    "1fcb214e2d8959ade4af904b09f0f3ecd8a1f43995f3a4e0c33a42aa327973fc": "1.1.1 EN",
  },
};

/** Jeux GBA, sur le même principe. */
const JEUX_GBA = {
  AXV: { cle: "rubis", nom: "Pokémon Rubis", famille: "rs" },
  AXP: { cle: "saphir", nom: "Pokémon Saphir", famille: "rs" },
  BPE: { cle: "emeraude", nom: "Pokémon Émeraude", famille: "e" },
  BPR: { cle: "rouge-feu", nom: "Pokémon Rouge Feu", famille: "frlg" },
  BPG: { cle: "vert-feuille", nom: "Pokémon Vert Feuille", famille: "frlg" },
};

/** Un hack GBA garde souvent l'en-tête de l'original : son empreinte est celle de tout le fichier. */
const HACKS_GBA = {
  "9ca1c7be17fa26a52f4a8f24517e21438684b49a916d1f85ad8c8cd955520f68": {
    cle: "emerald-legacy",
    nom: "Pokémon Emerald Legacy",
    famille: "el",
    hack: true,
    memeSauvegarde: true,
    deplacee: true,
  },
  "9623d05908aa5ea086535c6830a69bb3fcfe9bfd1b017e0101352e520587571a": {
    cle: "inclement-emerald",
    nom: "Pokémon Inclement Emerald",
    famille: "ie",
    hack: true,
  },
  "355fd4271330bddefcd8bda4f6d34dcc188ff27db8d57f1a69aafc043366d387": {
    cle: "soulgold",
    nom: "Pokémon SoulGold",
    famille: "sg",
    hack: true,
  },
  "42402f53fe5842651f48477f1f8a5e72277658cb6f12d540da9d9f965961e309": {
    cle: "wishes",
    nom: "Pokémon Wishes of Tomorrow",
    famille: "wt",
    hack: true,
  },
  "679d112cdfe699c2793d82c7e7999ac9dfca9e222ad5a85d4f8f1e457cd0283f": {
    cle: "radical-red",
    nom: "Pokémon Radical Red",
    famille: "rr",
    hack: true,
  },
};

/**
 * Somme de contrôle (CRC32) de chaque cartouche GBA connue d'UPR FVX. Un jeu modifié garde souvent le
 * code de l'original : c'est ce qui les sépare.
 */
const CARTOUCHES_GBA = new Set(
  `F0815EE7 61641576 AEAC73E6 554DEDC4 BAFEDAE5 9CC4410E 1F1C08FB DD88761C D69C96CC
   84EE4776 DAFFECEC 690FD310 9F981F72 3581A05F 2AE49146 A3FDCCB1 15E1E280 CAE89464
   6FCD7A98 B0C40C7C 34C9DF89 EB0729CF B980FFF5 A04F5F0B F2C88931 8C4D3108 C18231A9
   9305E793 0C7992A9 5EFE4493 A0AEC80A 5DC668F6 BA3285E3 1A81EEDF D12F1FDD 9F08064E
   2CA11D59 73A72167 16974506 CEE9471A FD1EEB78 4881F3F8 3B2056E9 BB640DF7 0A48556B`.split(/\s+/),
);

/**
 * Jeux Game Boy, par le titre écrit dans la cartouche. À partir d'Or et Argent, il finit par un code de
 * quatre lettres.
 */
const JEUX_GB = [
  { titre: /^POKEMON RED/, cle: "rouge", nom: "Pokémon Rouge", famille: "rb" },
  { titre: /^POKEMON BLUE/, cle: "bleu", nom: "Pokémon Bleu", famille: "rb" },
  { titre: /^POKEMON YEL/, cle: "jaune", nom: "Pokémon Jaune", famille: "j" },
  { titre: /^.{11}AAU/s, cle: "or", nom: "Pokémon Or", famille: "oa" },
  { titre: /^.{11}AAX/s, cle: "argent", nom: "Pokémon Argent", famille: "oa" },
  { titre: /^.{11}B[YX]T/s, cle: "cristal", nom: "Pokémon Cristal", famille: "c" },
];

/** Même contrôle que pour la GBA. */
const CARTOUCHES_GB = new Set(
  `9F7FDD53 D6DA8A1A 7D527D62 13652705 BAEACD2B E4468D14 4EC85504 337FCE11 50E2FC1D
   D8507D8A D95416F9 89197825 9C336307 2945ACEB 4D0984A9 D03426E9 7A01E45A 8B56FE33
   964B7A10 6BDE3C3E 8AD48636 EE6F5188 3358E30A 524478D4 4EF7F2A5 BE1B928A 0AEA5383
   270C4ECC 37A70702 E0C216EA 4889DFAA 96C9DB95 3434A92B 1D9FAAC5 4C184CE3 CBA6D2D4
   878B2AA7 616D85DE FF0A6F8A D45AC039`.split(/\s+/),
);

const TOUS = [JEUX, JEUX_DS, HACKS_DS, JEUX_GBA, HACKS_GBA, JEUX_GB].flatMap((x) => Object.values(x));
/** Les jeux libres se rangent après ceux que Cartouche connaît. */
const ordre = (cle) => {
  const rang = TOUS.findIndex((j) => j.cle === cle);
  return rang < 0 ? TOUS.length : rang;
};
const famille = (cle) => TOUS.find((j) => j.cle === cle)?.famille;
const estHack = (cle) => !!TOUS.find((j) => j.cle === cle)?.hack;
/** Un hack dont l'outil de la banque ne sait pas lire la sauvegarde. */
const aSaSauvegarde = (cle) => estHack(cle) && !TOUS.find((j) => j.cle === cle).memeSauvegarde;
/** Un hack dont la sauvegarde a gardé ses boîtes, mais déplacé le Pokédex. */
const estDeplacee = (cle) => !!TOUS.find((j) => j.cle === cle)?.deplacee;
const UNITE = 0x200;

/* ---- Jeux libres : ROM hacks et fangames, lancés tels quels. ---- Leur contenu est inconnu : ni
 * randomizer, ni fiche, ni banque, ni succès. Leur clé porte leur console. */
const LIBRE = /^libre-(3ds|ds|gba)-/;
const estLibre = (cle) => LIBRE.test(cle);
const consoleDe = (cle) => LIBRE.exec(cle)?.[1] ?? familles.consoleDe(famille(cle));
const POKEMON = /pok[eé]mon/i;

/** « Run_&_Bun-v1.07 » et « run and bun » : mêmes lettres, sans ponctuation, espaces ni accents. */
const lettres = (nom) =>
  nom
    .normalize("NFD")
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\band\b|[^a-z0-9]/g, "");
const DEBUTS = Object.values(ROMHACKS).flat().map(lettres);

/** Au nom du fichier : « Pokémon », ou un ROM hack connu, dont beaucoup n'ont pas ce mot dans leur nom. */
function semblePokemon(fichier) {
  const nom = path.basename(fichier).normalize("NFC");
  return POKEMON.test(nom) || DEBUTS.some((debut) => lettres(nom).startsWith(debut));
}

/** « Pokemon_X (Europe) [b1].nds » devient « Pokémon X ». */
const deFichier = (fichier) => {
  const nom = path.basename(fichier, path.extname(fichier)).normalize("NFC").replace(/_/g, " ");
  const court = nom
    .replace(/\[[^\]]*\]|\([^)]*\)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return (court || nom).replace(POKEMON, "Pokémon");
};

/** « interne » : le titre écrit dans la ROM. « pokemon » : faux pour un jeu qui n'en a pas l'air. */
function enLibre({ famille: _famille, connue: _connue, ...jeu }, console_, interne = "") {
  const marque = crypto.createHash("sha256").update(`${jeu.empreinte} ${jeu.taille}`).digest("hex");
  return {
    ...jeu,
    cle: `libre-${console_}-${marque.slice(0, 12)}`,
    nom: deFichier(jeu.chemin),
    // Il sert à nommer des fichiers, et un fangame y écrit parfois n'importe quoi.
    titre: /^[A-Z0-9]+$/i.test(jeu.titre) ? jeu.titre : "LIBRE",
    libre: true,
    pokemon: !!jeu.cle || semblePokemon(jeu.chemin) || POKEMON.test(interne),
  };
}

const PATCHS = [".ips", ".ups", ".bps", ".xdelta", ".vcdiff"];
const JEUX_PC = [".exe", ".rgssad", ".rgss2a", ".rgss3a", ".rxproj"];

function analyser(fichier) {
  const ext = path.extname(fichier).toLowerCase();
  if (ext === ".cia")
    throw new Souci(
      "Les fichiers .cia ne sont pas pris en charge. Il faut l'image de ta cartouche, en .3ds ou .cci.",
    );
  if (PATCHS.includes(ext))
    throw new Souci(
      "Ce fichier est un patch, pas un jeu. Applique-le d'abord à ta ROM, puis ajoute la ROM obtenue.",
    );
  if (JEUX_PC.includes(ext))
    throw new Souci(
      "Ce fichier est un programme PC, pas une ROM. Un fangame PC se lance tout seul, sans Cartouche.",
    );
  if (![".3ds", ".cci", ".cxi", ".nds", ".gba", ".gb", ".gbc"].includes(ext))
    throw new Souci(
      "Ce fichier n'est pas une ROM 3DS, DS, GBA ou Game Boy. Formats acceptés : .3ds, .cci, .cxi, .nds, .gba, .gbc ou .gb.",
    );

  let descripteur;
  try {
    descripteur = fs.openSync(fichier, "r");
  } catch {
    throw new Souci(
      "Impossible d'ouvrir la ROM. Vérifie qu'elle existe et qu'aucun autre programme ne la bloque.",
    );
  }
  try {
    const infos = fs.fstatSync(descripteur);
    const taille = infos.size;
    const lireA = (pos, longueur) => {
      const octets = Buffer.alloc(longueur);
      fs.readSync(descripteur, octets, 0, longueur, pos);
      return octets;
    };
    const tete = lireA(0, 0x200);
    if (ext === ".nds") return deDs(fichier, tete, infos);
    if (ext === ".gba") return deGba(fichier, tete, infos);
    if (ext === ".gb" || ext === ".gbc") return deGb(fichier, tete, infos);
    let debut = 0;
    if (tete.toString("latin1", 0x100, 0x104) === "NCSD") {
      debut = tete.readUInt32LE(0x120) * UNITE;
    } else if (tete.toString("latin1", 0x100, 0x104) !== "NCCH") {
      throw new Souci("Ce fichier n'a pas la structure d'un jeu 3DS. L'extraction a peut-être échoué.");
    }
    const ncch = lireA(debut, 0x200);
    if (ncch.toString("latin1", 0x100, 0x104) !== "NCCH")
      throw new Souci("La ROM est abîmée : le programme du jeu est introuvable. Refais l'extraction.");
    const fin = debut + ncch.readUInt32LE(0x104) * UNITE;
    if (fin > taille)
      throw new Souci(
        "La ROM est incomplète : il manque la fin du fichier. Refais l'extraction ou la copie.",
      );
    const titre = ncch.readBigUInt64LE(0x118).toString(16).toUpperCase().padStart(16, "0");
    const jeu = JEUX[titre];
    if (!(ncch[0x18f] & 0x04))
      throw Object.assign(
        new Souci(
          "La ROM est chiffrée : ni l'émulateur ni le randomizer ne peuvent la lire. Refais l'extraction de ta cartouche avec GodMode9 en choisissant la version déchiffrée (« decrypted »).",
        ),
        { autreJeu: !jeu && !semblePokemon(fichier) },
      );
    const trouve = {
      ...jeu,
      titre,
      chemin: fichier,
      taille,
      modifie: Math.trunc(infos.mtimeMs),
      produit: ncch.toString("latin1", 0x150, 0x160).replace(/\0+$/, ""),
      empreinte: crypto.createHash("sha256").update(tete).update(ncch).digest("hex"),
    };
    return jeu ? trouve : enLibre(trouve, "3ds");
  } finally {
    fs.closeSync(descripteur);
  }
}

/** Somme de contrôle du logo Nintendo, la même partout : les outils des fangames DS l'écrivent aussi. */
const LOGO_DS = 0xcf56;

function deDs(fichier, tete, infos) {
  const interne = tete.toString("latin1", 0, 12).replace(/[\0-\x1f]/g, "");
  if ((interne.length < 4 || tete.readUInt32LE(0x84) !== 0x4000) && tete.readUInt16LE(0x15c) !== LOGO_DS)
    throw new Souci("Ce fichier n'a pas la structure d'un jeu DS. L'extraction a peut-être échoué.");
  const code = tete.toString("latin1", 0x0c, 0x10);
  const empreinte = crypto.createHash("sha256").update(tete).digest("hex");
  const jeu = HACKS_DS[empreinte] ?? JEUX_DS[code.slice(0, 3)];
  if (jeu && tete.readUInt32LE(0x80) > infos.size)
    throw new Souci("La ROM est incomplète : il manque la fin du fichier. Refais l'extraction ou la copie.");
  const trouve = {
    ...jeu,
    titre: code,
    chemin: fichier,
    taille: infos.size,
    modifie: Math.trunc(infos.mtimeMs),
    produit: `NTR-${code}`,
    empreinte,
  };
  // Les repères d'un hack ne valent que pour les versions vérifiées : une autre se joue telle quelle.
  const connu = jeu && (!jeu.hack || HACKS_DS[empreinte] || VERSIONS[jeu.cle][empreinte]);
  if (connu) return trouve;
  const versions = Object.values(VERSIONS[jeu?.cle] ?? {}).join(", ");
  return { ...enLibre(trouve, "ds", interne), ...(versions && { versions }) };
}

/** 0x96 : l'octet que toute cartouche GBA porte à cette place. */
function deGba(fichier, tete, infos) {
  if (tete[0xb2] !== 0x96)
    throw new Souci("Ce fichier n'a pas la structure d'un jeu GBA. L'extraction a peut-être échoué.");
  const code = tete.toString("latin1", 0xac, 0xb0);
  const releve = releverEntiere(fichier, infos, CARTOUCHES_GBA);
  const jeu = HACKS_GBA[releve.empreinte] ?? JEUX_GBA[code.slice(0, 3)];
  const trouve = { ...jeu, titre: code, produit: `AGB-${code}`, ...releve };
  if (jeu?.hack) trouve.connue = true;
  return jeu && trouve.connue ? trouve : enLibre(trouve, "gba", tete.toString("latin1", 0xa0, 0xac));
}

/** 0xCE 0xED : le début du logo que toute cartouche Game Boy porte à cette place. */
function deGb(fichier, tete, infos) {
  if (tete.readUInt16BE(0x104) !== 0xceed)
    throw new Souci("Ce fichier n'a pas la structure d'un jeu Game Boy. L'extraction a peut-être échoué.");
  const texte = tete.toString("latin1", 0x134, 0x143);
  const trouve = JEUX_GB.find((jeu) => jeu.titre.test(texte));
  if (!trouve)
    throw Object.assign(
      new Souci(
        "Ce jeu Game Boy n'est pas pris en charge. Cartouche accepte Rouge, Bleu, Jaune, Or, Argent et Cristal.",
      ),
      { autreJeu: true },
    );
  const { titre: _, ...jeu } = trouve;
  const code = texte.slice(11, 15).replace(/\0/g, "") || texte.replace(/\0/g, "");
  return { ...jeu, titre: code, produit: code, ...releverEntiere(fichier, infos, CARTOUCHES_GB) };
}

/** Une petite cartouche se lit en entier : on sait alors si elle a été modifiée. */
function releverEntiere(fichier, infos, connues) {
  const tout = fs.readFileSync(fichier);
  return {
    chemin: fichier,
    taille: infos.size,
    modifie: Math.trunc(infos.mtimeMs),
    connue: connues.has(zlib.crc32(tout).toString(16).toUpperCase().padStart(8, "0")),
    empreinte: crypto.createHash("sha256").update(tout).digest("hex"),
  };
}

/** La ROM enregistrée est-elle toujours là, et est-ce toujours la même ? */
function controler(jeu) {
  if (!fs.existsSync(jeu.chemin))
    throw new Souci(
      t`La ROM de ${t(jeu.nom)} est introuvable. Elle a été déplacée ou renommée : ajoute-la de nouveau.`,
    );
  const r = analyser(jeu.chemin);
  if (r.empreinte !== jeu.empreinte || r.taille !== jeu.taille)
    throw new Souci(
      t`La ROM de ${t(jeu.nom)} a changé depuis son ajout. Remets la ROM d'origine pour continuer tes runs.`,
    );
}

module.exports = {
  TITRES_3DS: Object.keys(JEUX),
  TOUS,
  analyser,
  controler,
  famille,
  estHack,
  aSaSauvegarde,
  estDeplacee,
  consoleDe,
  estLibre,
  enLibre,
  deFichier,
  semblePokemon,
  ordre,
  JEUX,
  JEUX_DS,
  JEUX_GBA,
  JEUX_GB,
};
