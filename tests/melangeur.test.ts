import { expect, test } from "vitest";
import { req } from "./aide";

const { melanger, HACKS } = req("../electron/lib/melangeur-ds.cjs");
const { fichier, narc, textes } = req("../electron/lib/rom-ds.cjs");

const hack = HACKS.IMWE;
const DERNIER = 1085;
const LEGENDAIRES = [150, 151, 249];

function archive(fichiers: Buffer[]) {
  const table = Buffer.alloc(12 + fichiers.length * 8);
  table.write("BTAF");
  table.writeUInt32LE(table.length, 4);
  table.writeUInt32LE(fichiers.length, 8);
  let ici = 0;
  fichiers.forEach((f, i) => {
    table.writeUInt32LE(ici, 12 + i * 8);
    table.writeUInt32LE((ici += f.length), 16 + i * 8);
  });
  const noms = Buffer.alloc(16);
  noms.write("BTNF");
  noms.writeUInt32LE(16, 4);
  const tete = Buffer.alloc(16);
  tete.write("NARC");
  return Buffer.concat([tete, table, noms, Buffer.from("GMIF\0\0\0\0"), ...fichiers]);
}

/** Un fichier de textes chiffré comme ceux du jeu. */
function ecrireTextes(lignes: string[]) {
  const table = Buffer.alloc(4 + lignes.length * 8);
  const corps: Buffer[] = [];
  let ici = table.length;
  lignes.forEach((ligne, i) => {
    const b = Buffer.alloc((ligne.length + 1) * 2);
    let cle = 0x7c89;
    [...ligne, "\uffff"].forEach((c, k) => {
      b.writeUInt16LE(c.charCodeAt(0) ^ cle, k * 2);
      cle = ((cle << 3) | (cle >>> 13)) & 0xffff;
    });
    table.writeUInt32LE(ici, 4 + i * 8);
    table.writeUInt16LE(ligne.length + 1, 8 + i * 8);
    ici += b.length;
    corps.push(b);
  });
  const tete = Buffer.alloc(16);
  tete.writeUInt16LE(1, 0);
  tete.writeUInt16LE(lignes.length, 2);
  tete.writeUInt32LE(16, 12);
  return Buffer.concat([tete, table, ...corps]);
}

const mots = (...l: number[]) => Buffer.from(new Uint16Array(l).buffer);

/** Fausse ROM : la forme du jeu, aucun de ses contenus. */
function fausseRom(code = "IMWE") {
  const pokemon = Array.from({ length: DERNIER + 1 }, (_, i) => {
    const b = Buffer.alloc(76);
    b.fill(LEGENDAIRES.includes(i) ? 100 : 40 + (i % 40), 0, 6);
    b[22] = LEGENDAIRES.includes(i) ? 15 : 1;
    b[24] = 5; // un seul talent
    return b;
  });
  const apprentissage = pokemon.map((_, i) =>
    mots(1, 1, 2, 5, 3, 9, 4, 12, 5, 20, 100 + (i % 400), 50, 0xffff, 0xffff),
  );
  const zone = Buffer.alloc(232 * 4);
  for (let s = 0; s < 4; s++) {
    zone[s * 232] = 20;
    [10, 10, 25 | (1 << 11), 720].forEach((v, i) => {
      zone.writeUInt16LE(v, s * 232 + 8 + i * 4);
      zone.writeUInt16LE(0x0705, s * 232 + 10 + i * 4);
    });
  }
  const dresseurs = [Buffer.alloc(20), Buffer.from([3, 9, 0, 2, ...Array(16).fill(0)])];
  const equipe = Buffer.concat([
    mots(0x2032, 12, 19, 1, 77, 9, 9, 9, 9),
    mots(0x1032, 60, 150, 0, 78, 9, 9, 9, 9),
  ]);
  const contenus: Record<string, Buffer> = {
    [hack.fichiers.textes]: archive([
      ...Array.from({ length: hack.noms }, () => Buffer.alloc(0)),
      ecrireTextes(pokemon.map((_, i) => `Poké${i}`)),
    ]),
    [hack.fichiers.pokemon]: archive(pokemon),
    [hack.fichiers.apprentissage]: archive(apprentissage),
    [hack.fichiers.dresseurs]: archive(dresseurs),
    [hack.fichiers.equipes]: archive([Buffer.alloc(8), equipe]),
    [hack.fichiers.rencontres]: archive([zone]),
  };

  // Arborescence de la cartouche : un dossier par lettre de chemin.
  type Noeud = Map<string, Noeud | Buffer>;
  const racine: Noeud = new Map();
  for (const [chemin, contenu] of Object.entries(contenus)) {
    const morceaux = chemin.split("/");
    let ici = racine;
    for (const m of morceaux.slice(0, -1)) {
      if (!ici.has(m)) ici.set(m, new Map());
      ici = ici.get(m) as Noeud;
    }
    ici.set(morceaux.at(-1)!, contenu);
  }
  const dossiers: Noeud[] = [racine];
  for (const d of dossiers) for (const x of d.values()) if (x instanceof Map) dossiers.push(x);
  const fichiers: Buffer[] = [];
  const index = Buffer.alloc(dossiers.length * 8);
  const listes: Buffer[] = [];
  let suite = index.length;
  dossiers.forEach((d, i) => {
    index.writeUInt32LE(suite, i * 8);
    index.writeUInt16LE(fichiers.length, i * 8 + 4);
    const l: Buffer[] = [];
    for (const [nom, x] of d) {
      const dossier = x instanceof Map;
      l.push(Buffer.from([nom.length | (dossier ? 0x80 : 0)]), Buffer.from(nom));
      if (dossier) l.push(mots(0xf000 + dossiers.indexOf(x)));
      else fichiers.push(x);
    }
    l.push(Buffer.from([0]));
    listes.push(Buffer.concat(l));
    suite += listes.at(-1)!.length;
  });
  const noms = Buffer.concat([index, ...listes]);
  const tete = Buffer.alloc(0x200);
  tete.write(code, 0x0c);
  tete.writeUInt32LE(0x200, 0x40);
  tete.writeUInt32LE(0x200 + noms.length, 0x48);
  const places = Buffer.alloc(fichiers.length * 8);
  let ici = 0x200 + noms.length + places.length;
  fichiers.forEach((f, i) => {
    places.writeUInt32LE(ici, i * 8);
    places.writeUInt32LE((ici += f.length), i * 8 + 4);
  });
  return Buffer.concat([tete, noms, places, ...fichiers]);
}

const lireZone = (rom: Buffer) => narc(fichier(rom, hack.fichiers.rencontres))[0] as Buffer;
const lireEquipe = (rom: Buffer) => narc(fichier(rom, hack.fichiers.equipes))[1] as Buffer;
const valide = (n: number) => (n >= 1 && n <= 649) || (n >= 710 && n <= DERNIER);

test("les textes du jeu se lisent", () => {
  const rom = fausseRom();
  expect(textes(narc(fichier(rom, hack.fichiers.textes))[hack.noms])[720]).toBe("Poké720");
});

test("la même seed donne la même partie, une autre seed une autre", () => {
  const [a, b, c] = [fausseRom(), fausseRom(), fausseRom()];
  melanger(a, { seed: 1 });
  melanger(b, { seed: 1 });
  melanger(c, { seed: 2 });
  expect(a.equals(b)).toBe(true);
  expect(a.equals(c)).toBe(false);
  expect(a.length).toBe(fausseRom().length);
});

test("sauvages : même remplaçant dans toute la zone, taux et niveaux gardés, places vides laissées", () => {
  for (let seed = 0; seed < 30; seed++) {
    const rom = fausseRom();
    melanger(rom, { seed, sauvages: "hasard" });
    const zone = lireZone(rom);
    const lu = (s: number, i: number) => zone.readUInt16LE(s * 232 + 8 + i * 4);
    expect(lu(0, 0)).toBe(lu(0, 1));
    expect(new Set([lu(0, 0), lu(0, 2), lu(0, 3)]).size).toBe(3);
    for (let s = 0; s < 4; s++) {
      expect(zone[s * 232]).toBe(20);
      for (let i = 0; i < 4; i++) {
        expect(lu(s, i)).toBe(lu(0, i));
        expect(valide(lu(s, i))).toBe(true);
        expect(LEGENDAIRES).not.toContain(lu(s, i));
        expect(zone.readUInt16LE(s * 232 + 10 + i * 4)).toBe(0x0705);
      }
      expect(lu(s, 4)).toBe(0);
    }
  }
});

test("dresseurs : niveau et objet gardés, attaques de la nouvelle espèce, talent existant", () => {
  const rom = fausseRom();
  melanger(rom, { seed: 3 });
  const e = lireEquipe(rom);
  expect([e.readUInt16LE(2), e.readUInt16LE(8)]).toEqual([12, 77]);
  expect(valide(e.readUInt16LE(4))).toBe(true);
  expect(e.readUInt16LE(6)).toBe(0);
  expect(e[1]).toBe(0x10);
  expect([0, 1, 2, 3].map((k) => e.readUInt16LE(10 + k * 2))).toEqual([1, 2, 3, 4]);
  // Le légendaire en devient un autre.
  expect([151, 249]).toContain(e.readUInt16LE(18 + 4));
});

test("« origine » ne touche à rien", () => {
  const rom = fausseRom();
  melanger(rom, { seed: 4, sauvages: "origine", dresseurs: "origine" });
  expect(rom.equals(fausseRom())).toBe(true);
});

test("un jeu inconnu ou un réglage inconnu est refusé", () => {
  expect(() => melanger(fausseRom("ABCD"), { seed: 1 })).toThrow();
  expect(() => melanger(fausseRom(), { seed: 1, sauvages: "tout" })).toThrow();
});
