// Lecture seule des en-têtes d'une ROM 3DS, DS ou GBA. La ROM n'est jamais ouverte en écriture.
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const crypto = require("crypto");
const familles = require("./familles.cjs");
const { Souci } = require("./util.cjs");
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
};

/** Jeux GBA, sur le même principe. */
const JEUX_GBA = {
  AXV: { cle: "rubis", nom: "Pokémon Rubis", famille: "rs" },
  AXP: { cle: "saphir", nom: "Pokémon Saphir", famille: "rs" },
  BPE: { cle: "emeraude", nom: "Pokémon Émeraude", famille: "e" },
  BPR: { cle: "rouge-feu", nom: "Pokémon Rouge Feu", famille: "frlg" },
  BPG: { cle: "vert-feuille", nom: "Pokémon Vert Feuille", famille: "frlg" },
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

const TOUS = [JEUX, JEUX_DS, JEUX_GBA].flatMap((x) => Object.values(x));
const ordre = (cle) => TOUS.findIndex((j) => j.cle === cle);
const famille = (cle) => TOUS.find((j) => j.cle === cle)?.famille;
const consoleDe = (cle) => familles.consoleDe(famille(cle));
const UNITE = 0x200;

function analyser(fichier) {
  const ext = path.extname(fichier).toLowerCase();
  if (ext === ".cia")
    throw new Souci(
      "Les fichiers .cia ne sont pas pris en charge. Il faut l'image de ta cartouche, en .3ds ou .cci.",
    );
  if (![".3ds", ".cci", ".cxi", ".nds", ".gba"].includes(ext))
    throw new Souci(
      "Ce fichier n'est pas une ROM 3DS, DS ou GBA. Formats acceptés : .3ds, .cci, .cxi, .nds ou .gba.",
    );
  // Java reçoit ses arguments dans l'encodage Windows d'Europe de l'Ouest.
  if (/[^\u0000-\u00ff]/.test(fichier))
    throw new Souci(
      "Le chemin de la ROM contient des caractères spéciaux que le randomizer ne sait pas lire. Déplace la ROM dans un dossier au nom simple.",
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
    if (!jeu)
      throw Object.assign(
        new Souci(
          "Ce jeu n'est pas pris en charge. Cartouche accepte les huit jeux Pokémon de la 3DS : X, Y, Rubis Oméga, Saphir Alpha, Soleil, Lune, Ultra-Soleil et Ultra-Lune.",
        ),
        { autreJeu: true },
      );
    if (!(ncch[0x18f] & 0x04))
      throw new Souci(
        "La ROM est chiffrée : ni l'émulateur ni le randomizer ne peuvent la lire. Refais l'extraction de ta cartouche avec GodMode9 en choisissant la version déchiffrée (« decrypted »).",
      );
    return {
      ...jeu,
      titre,
      chemin: fichier,
      taille,
      modifie: Math.trunc(infos.mtimeMs),
      produit: ncch.toString("latin1", 0x150, 0x160).replace(/\0+$/, ""),
      empreinte: crypto.createHash("sha256").update(tete).update(ncch).digest("hex"),
    };
  } finally {
    fs.closeSync(descripteur);
  }
}

function deDs(fichier, tete, infos) {
  if (
    tete.toString("latin1", 0, 12).replace(/[\0-\x1f]/g, "").length < 4 ||
    tete.readUInt32LE(0x84) !== 0x4000
  )
    throw new Souci("Ce fichier n'a pas la structure d'un jeu DS. L'extraction a peut-être échoué.");
  const code = tete.toString("latin1", 0x0c, 0x10);
  const jeu = JEUX_DS[code.slice(0, 3)];
  if (!jeu)
    throw Object.assign(
      new Souci(
        "Ce jeu DS n'est pas pris en charge. Cartouche accepte Diamant, Perle, Platine, HeartGold, SoulSilver, Noir, Blanc, Noir 2 et Blanc 2.",
      ),
      { autreJeu: true },
    );
  if (tete.readUInt32LE(0x80) > infos.size)
    throw new Souci("La ROM est incomplète : il manque la fin du fichier. Refais l'extraction ou la copie.");
  return {
    ...jeu,
    titre: code,
    chemin: fichier,
    taille: infos.size,
    modifie: Math.trunc(infos.mtimeMs),
    produit: `NTR-${code}`,
    empreinte: crypto.createHash("sha256").update(tete).digest("hex"),
  };
}

/** 0x96 : l'octet que toute cartouche GBA porte à cette place. */
function deGba(fichier, tete, infos) {
  if (tete[0xb2] !== 0x96)
    throw new Souci("Ce fichier n'a pas la structure d'un jeu GBA. L'extraction a peut-être échoué.");
  const code = tete.toString("latin1", 0xac, 0xb0);
  const jeu = JEUX_GBA[code.slice(0, 3)];
  if (!jeu)
    throw Object.assign(
      new Souci(
        "Ce jeu GBA n'est pas pris en charge. Cartouche accepte Rubis, Saphir, Émeraude, Rouge Feu et Vert Feuille.",
      ),
      { autreJeu: true },
    );
  const tout = fs.readFileSync(fichier);
  return {
    ...jeu,
    titre: code,
    chemin: fichier,
    taille: infos.size,
    modifie: Math.trunc(infos.mtimeMs),
    produit: `AGB-${code}`,
    connue: CARTOUCHES_GBA.has(zlib.crc32(tout).toString(16).toUpperCase().padStart(8, "0")),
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
  consoleDe,
  ordre,
  JEUX,
  JEUX_DS,
  JEUX_GBA,
};
