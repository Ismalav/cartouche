import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
const req = createRequire(import.meta.url);
const gba = req("../electron/lib/sauvegarde-gba.cjs").soulgold;
const banque = req("../electron/lib/banque.cjs");
const compact = req("../electron/lib/compact.cjs");
const { bossBattus, decrire: decrireBadges } = req("../electron/lib/badges.cjs");
const { creer } = req("../electron/lib/memoire-gba.cjs");
const { deListe } = req("../electron/lib/objets.cjs");
const { pourJeu } = req("../electron/lib/options.cjs");
const rom = req("../electron/lib/rom.cjs");
const CLE = "soulgold";
const SECTEUR = 0x1000;
const DONNEES = 3968;
const REMPLIS = [0xb30, DONNEES, DONNEES, DONNEES, 0xdd4, ...Array(9).fill(DONNEES)];
const PC = 43456;

const fiche = {
  internes: Object.assign(Array(1578).fill(0), { 25: 25, 1100: "479-2" }),
  especes: {
    25: {
      n: ["Pikachu", "Pikachu"],
      t: ["ELECTRIC"],
      s: [35, 55, 40, 50, 50, 90],
      c: 0,
      k: [9, 0, 31],
      g: 127,
    },
    "479-2": { n: ["Motisma", "Rotom"], t: ["WATER"], s: [50, 65, 107, 105, 107, 86], c: 0, k: [26], g: 255 },
  },
  attaques: { 33: ["Charge", "Tackle", "NORMAL", "PHYSICAL", 40, 100, 35] },
  talents: Array.from({ length: 320 }, (_, i) => [`T${i}`, `T${i}`]),
  objets: ["", "Poké Ball", "Great Ball", "Ultra Ball"],
};

/** Un vrai starter du jeu, avec d'autres valeurs là où le jeu n'avait que des zéros. */
function pokemon(pid = 0x12345678, espece = 25) {
  const p = Buffer.alloc(68);
  p.writeUInt32LE(pid, 0);
  p.writeUInt32LE(0x00cafe42, 4);
  p.fill(0xff, 8, 20);
  Buffer.from([0xca, 0xdd, 0xdf, 0xd5]).copy(p, 8); // Pika
  p[20] = 2;
  p[21] = 2;
  p.fill(0xff, 22, 29);
  Buffer.from([0xd4, 0xe3, 0x1b]).copy(p, 22); // Zoé
  p.writeUInt32LE((espece | (3 << 16) | (2 << 26)) >>> 0, 32);
  p.writeUInt32LE(1000 | (1 << 24), 36);
  p.writeUInt32LE(70 | (232 << 16) | (5 << 24), 40);
  p.writeUInt32LE(33, 44);
  p.writeUInt32LE(2 << 29, 48);
  p.writeUInt32LE(40, 52);
  p[59] = 7;
  p.writeUInt32LE(31 | (12 << 15), 64);
  return p;
}

const somme = (octets: Buffer) => {
  let total = 0;
  for (let i = 0; i < octets.length; i += 4) total = (total + octets.readUInt32LE(i)) >>> 0;
  return ((total >>> 16) + total) & 0xffff;
};

function entete(ou: Buffer, longueur: number, utile: Buffer) {
  ou.writeUInt32LE(0x31325842, 0);
  ou.writeUInt16LE(1, 4);
  ou.writeUInt16LE(longueur, 6);
  ou.writeUInt16LE(somme(utile), 8);
  ou.writeUInt16LE(~somme(utile) & 0xffff, 10);
}

/** Deux sauvegardes dans le désordre, comme le jeu les écrit ; la seconde est la dernière. */
function fabriquer(equipe: Buffer[] = [], pv = 20, lettre = 0xff) {
  const s = Buffer.alloc(0x20010, 0xff);
  const pc = Buffer.alloc(PC);
  pc.fill(0xff, 404 + 21 * 30 * 68, 404 + 21 * 30 * 68 + 21 * 9);
  entete(pc, PC - 16, pc.subarray(16));
  pc.writeUInt32LE(~0x31325842 >>> 0, 12);
  const pied = (debut: number, numero: number, rempli: number, compteur: number) => {
    s.writeUInt16LE(numero, debut + 0xff4);
    s.writeUInt16LE(somme(s.subarray(debut, debut + rempli)), debut + 0xff6);
    s.writeUInt32LE(0x21325842, debut + 0xff8);
    s.writeUInt32LE(compteur, debut + 0xffc);
  };
  for (const copie of [0, 1]) {
    for (let i = 0; i < 14; i++) {
      const [debut, numero] = [(copie * 14 + i) * SECTEUR, (i + 3) % 14];
      s.fill(0, debut, debut + SECTEUR);
      if (numero === 0) Buffer.from([0xd4, 0xe3, 0x1b, 0xff]).copy(s, debut);
      if (numero === 1) {
        s[debut + 0x234] = equipe.length;
        equipe.forEach((p, n) => {
          p.copy(s, debut + 0x238 + 96 * n);
          s[debut + 0x238 + 96 * n + 81] = lettre;
          s.writeUInt16LE(pv, debut + 0x238 + 96 * n + 82);
        });
      }
      if (numero === 4) pc.copy(s, debut + 1562, 10 * DONNEES, 10 * DONNEES + 1944);
      if (numero >= 5) pc.copy(s, debut, (numero - 5) * DONNEES, (numero - 4) * DONNEES);
      pied(debut, numero, REMPLIS[numero], 6 + copie);
    }
    const [fin, suite] = [(28 + copie) * SECTEUR, (30 + copie) * SECTEUR];
    s.fill(0, fin, fin + SECTEUR);
    pc.copy(s, fin + 12, 10 * DONNEES + 1944);
    entete(s.subarray(fin), 3420, s.subarray(fin + 12, fin + 12 + 3420));
    pied(fin, 28 + copie, DONNEES, 6 + copie);
    s.fill(0, suite, suite + SECTEUR);
    pc.copy(s, suite, 9 * DONNEES, 10 * DONNEES);
    pied(suite, 30 + copie, DONNEES, 6 + copie);
  }
  return s;
}
const voyageurs = (nombre: number) =>
  Array.from({ length: nombre }, (_, i) => ({
    id: String(i),
    octets: pokemon(0x1000 + i).toString("base64"),
    experience: null,
  }));

describe("SoulGold", () => {
  it("est un hack de Johto sur GBA, avec ses propres réglages", () => {
    expect(rom.famille(CLE)).toBe("sg");
    expect(banque.sauvegardeDe(CLE)).toBe(gba);
    const ids = pourJeu("sg").flatMap((c: any) => c.options.map((o: any) => o.id));
    expect(ids).not.toContain("limites");
    expect(ids).not.toContain("chromatiques");
    expect(deListe([], "sg").soins[523]).toEqual([253, 0]);
    expect(deListe([], "sg").soins[32]).toEqual([255, 1]);
  });
  it("ne compte que les badges de Johto pour les limites de niveau", () => {
    expect(bossBattus("sg", Array(16).fill(true))).toBe(8);
    const badges = decrireBadges("sg", []);
    expect(badges.length).toBe(16);
    expect(badges[8]).toEqual({ type: "ROCK", nom: null, pris: false });
  });
  it("lit les champs serrés d'un Pokémon", () => {
    const lue = gba.lire(fabriquer([pokemon(), pokemon(5, 1100)]));
    expect(lue).toMatchObject({ etat: "lue", dresseur: "Zoé" });
    expect(lue.boites.length).toBe(21);
    const vu = (i: number) => gba.decrire(lue.equipe[i], { nom: "SG", fiche, langue: "fr" });
    expect(vu(0)).toMatchObject({
      espece: 25,
      surnom: "Pika",
      niveau: 10,
      talent: "T31",
      objet: "Ultra Ball",
      ball: "Great Ball",
      dresseur: "Zoé",
      niveauRencontre: 5,
      individuelles: [31, 0, 0, 0, 0, 12],
      effort: [0, 0, 0, 0, 0, 7],
      attaques: [{ nom: "Charge", pp: 40, ppMax: 42 }],
    });
    expect(vu(1)).toMatchObject({ espece: 479, forme: 2, types: ["WATER"], sexe: null });
  });
  it("reconnaît les shinys tirés et ceux que le jeu a voulus", () => {
    const shiny = pokemon((((0x00ca ^ 0xfe42 ^ 0x1234) << 16) | 0x1234) >>> 0);
    expect(compact.lire(shiny).eclat).toBe(0);
    expect(compact.lire(pokemon()).eclat).toBe(0xffff);
    shiny[31] |= 0x40;
    expect(compact.lire(shiny).eclat).toBe(0xffff);
    const voulu = pokemon();
    voulu[31] |= 0x40;
    expect(compact.lire(voulu).eclat).toBe(0);
  });
  it("remplit les 21 boîtes, puis reprend tout", () => {
    const avant = fabriquer([pokemon()]);
    const { octets, poses } = gba.poser(avant, CLE, voyageurs(630));
    expect(poses.at(-1)).toEqual({ id: "629", refus: null, boite: 20, place: 29 });
    expect(gba.estIntacte(avant, octets, poses)).toBe(true);
    // L'ancienne sauvegarde et ses secteurs en plus restent tels quels.
    for (const [debut, fin] of [
      [0, 14],
      [28, 29],
      [30, 31],
    ])
      expect(
        octets
          .subarray(debut * SECTEUR, fin * SECTEUR)
          .equals(avant.subarray(debut * SECTEUR, fin * SECTEUR)),
      ).toBe(true);
    expect(gba.poser(octets, CLE, voyageurs(1)).poses[0].refus).not.toBeNull();
    const partants = poses.map(({ id, boite, place }: any) => ({
      id,
      boite,
      place,
      octets: voyageurs(630)[Number(id)].octets,
    }));
    const repris = gba.retirer(octets, partants);
    expect(gba.estBienRetire(octets, repris.octets, repris.poses)).toBe(true);
    expect(repris.octets.equals(avant)).toBe(true);
  });
  it("retire de l'équipe, sauf le dernier en forme et les porteurs de lettre", () => {
    const [un, deux] = [pokemon(1), pokemon(2)];
    const retirer = (s: Buffer, place: number, p: Buffer) =>
      gba.retirer(s, [{ id: "0", boite: null, place, octets: p.toString("base64") }]);
    expect(retirer(fabriquer([un]), 0, un).poses[0].refus).toBe("dernier");
    expect(retirer(fabriquer([un, deux], 20, 0), 0, un).poses[0].refus).toBe("lettre");
    const avant = fabriquer([un, deux]);
    const { octets, poses } = retirer(avant, 0, un);
    expect(gba.estBienRetire(avant, octets, poses)).toBe(true);
    expect(gba.lire(octets).equipe.map((p: Buffer) => p.equals(deux))).toEqual([true]);
  });
  it("refuse un Pokémon que le jeu rejetterait", () => {
    const mauvais = pokemon();
    mauvais[67] |= 0x80;
    const { poses } = gba.poser(fabriquer(), CLE, [
      { id: "0", octets: mauvais.toString("base64"), experience: null },
    ]);
    expect(poses[0].refus).not.toBeNull();
  });
  it("revient à la sauvegarde d'avant si un seul secteur est abîmé", () => {
    for (const secteur of [20, 29, 31]) {
      const s = fabriquer([pokemon()]);
      s[secteur * SECTEUR + 20] ^= 1;
      expect(gba.lire(s).etat).toBe("lue");
      s[(secteur - (secteur > 27 ? 1 : 14)) * SECTEUR + 20] ^= 1;
      expect(gba.lire(s).etat).toBe("illisible");
    }
    expect(gba.lire(Buffer.alloc(0x20000, 0xff)).etat).toBe("vide");
  });
  it("lit en mémoire l'équipe, le sac et les seize badges", async () => {
    const grande = Buffer.alloc(0x40000);
    const petite = Buffer.alloc(0x8000);
    const un = 0x10000;
    petite.writeUInt32LE(0x02000000 + un, 0x40c4);
    petite.writeUInt32LE(0x02000000 + un + 0x3cd4, 0x40c0);
    petite.writeUInt32LE(0x02000000 + un - 0xaa40, 0x40c8);
    grande.writeUInt32LE(0xabcd1234, un + 0x3cd4 + 0xb4);
    grande[0x38c1d] = 1;
    pokemon(7, 1100).copy(grande, 0x38e68);
    grande[0x38e68 + 80] = 10;
    grande.writeUInt16LE(30, 0x38e68 + 82);
    grande.writeUInt16LE(28, un + 0x7a0);
    grande.writeUInt16LE(3 ^ 0x1234, un + 0x7a2);
    grande.writeUInt16LE(0x0018, un + 0x19ca);
    grande.writeUInt16LE(0x0102, un + 0x19da);
    const jeu = creer(
      "sg",
      "BPEE",
      async (a: number, n: number) =>
        a >= 0x03000000
          ? petite.subarray(a - 0x03000000, a - 0x03000000 + n)
          : grande.subarray(a - 0x02000000, a - 0x02000000 + n),
      async (a: number, octets: Buffer) => octets.copy(grande, a - 0x02000000),
    );
    expect(await jeu.equipe(fiche)).toMatchObject([{ espece: 479, forme: 2, nature: 7, niveau: 10 }]);
    expect(await jeu.sac()).toEqual([{ id: 28, n: 3 }]);
    const badges = await jeu.badges();
    expect(badges.flatMap((b: boolean, i: number) => (b ? [i] : []))).toEqual([0, 1, 8, 15]);
    // Mort pour de bon : seuls ses PV changent.
    const [mort] = await jeu.equipe(fiche);
    expect(mort.pv).toBeGreaterThan(0);
    await jeu.mettreKo(mort);
    expect(await jeu.equipe(fiche)).toEqual([{ ...mort, pv: 0 }]);
  });
});
