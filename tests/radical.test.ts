import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
const req = createRequire(import.meta.url);
const gba = req("../electron/lib/sauvegarde-gba.cjs").radical;
const { points } = req("../electron/lib/sauvegarde-hack.cjs");
const banque = req("../electron/lib/banque.cjs");
const reduit = req("../electron/lib/reduit.cjs");
const { bossBattus, decrire: decrireBadges } = req("../electron/lib/badges.cjs");
const { creer } = req("../electron/lib/memoire-gba.cjs");
const { deListe } = req("../electron/lib/objets.cjs");
const { pourJeu } = req("../electron/lib/options.cjs");
const rom = req("../electron/lib/rom.cjs");
const CLE = "radical-red";
const SECTEUR = 0x1000;
const REMPLIS = [0xf24, 0xff0, 0xff0, 0xff0, 0xd98, ...Array(8).fill(0xff0), 0x450];
/** Arcko n'a pas le même numéro dans le jeu et dans le Pokédex. */
const INTERNE = 277;

const fiche = {
  internes: Object.assign(Array(1376).fill(0), { 1: 1, [INTERNE]: 252 }),
  especes: {
    1: {
      n: ["Bulbizarre", "Bulbasaur"],
      t: ["GRASS"],
      s: [45, 49, 49, 65, 65, 45],
      c: 8,
      k: [65, 0, 34],
      g: 31,
    },
    252: { n: ["Arcko", "Treecko"], t: ["GRASS"], s: [40, 45, 35, 65, 55, 70], c: 8, k: [65, 7, 84], g: 31 },
  },
  attaques: {
    33: ["Charge", "Tackle", "NORMAL", "PHYSICAL", 40, 100, 35],
    500: ["Force Ajoutée", "Stored Power", "PSYCHIC", "SPECIAL", 20, 100, 10],
  },
  attaquesDuJeu: Object.assign(Array(829).fill(0), { 33: 33, 700: 500 }),
  talentsDuJeu: Object.assign(Array(256).fill(0), { 9: 65 }),
  talents: Array.from({ length: 320 }, (_, i) => [`T${i}`, `T${i}`]),
  objets: ["", "Poké Ball", "Great Ball", "Ultra Ball"],
};

/** Un Pokémon de l'équipe : en clair, sans somme. */
function equipier(pid = 0x12345678, espece = 1, cache = false) {
  const p = Buffer.alloc(100);
  p.writeUInt32LE(pid, 0);
  p.writeUInt32LE(0x00cafe42, 4);
  p.fill(0xff, 8, 27);
  Buffer.from([0xca, 0xdd, 0xdf, 0xd5]).copy(p, 8); // Pika
  p[0x12] = 2;
  p[0x13] = 2;
  Buffer.from([0xd4, 0xe3, 0x1b]).copy(p, 0x14); // Zoé
  p[0x1b] = 5;
  p.writeUInt16LE(espece, 0x20);
  p.writeUInt16LE(3, 0x22);
  p.writeUInt32LE(134, 0x24);
  p[0x28] = 1 | (2 << 2);
  p[0x29] = 70;
  p[0x2a] = 2;
  [33, 700].forEach((id, i) => p.writeUInt16LE(id, 0x2c + 2 * i));
  p[0x34] = 40;
  p[0x35] = 9;
  [1, 2, 3, 4, 5, 6].forEach((n, i) => (p[0x38 + i] = n));
  p[0x45] = 88;
  p.writeUInt16LE(5 | (3 << 7), 0x46);
  p.writeUInt32LE((31 | (12 << 15) | (cache ? 0x80000000 : 0)) >>> 0, 0x48);
  p[0x54] = 5;
  p[0x55] = 0xff;
  p.writeUInt16LE(20, 0x56);
  return p;
}
const pokemon = (...champs: Parameters<typeof equipier>) => reduit.reduire(equipier(...champs));

const somme = (octets: Buffer) => {
  let total = 0;
  for (let i = 0; i < octets.length; i += 4) total = (total + octets.readUInt32LE(i)) >>> 0;
  return ((total >>> 16) + total) & 0xffff;
};

/** Deux sauvegardes dans le désordre ; la seconde est la dernière. Les deux derniers secteurs n'ont pas de somme. */
function fabriquer(equipe: Buffer[] = []) {
  const s = Buffer.alloc(0x20000, 0);
  for (let i = 0; i < 28; i++) {
    const [debut, numero] = [i * SECTEUR, (i + 3) % 14];
    if (numero === 0) Buffer.from([0xd4, 0xe3, 0x1b, 0xff]).copy(s, debut);
    if (numero === 1) {
      s[debut + 0x34] = equipe.length;
      equipe.forEach((p, n) => p.copy(s, debut + 0x38 + 100 * n));
    }
    s.writeUInt16LE(numero, debut + 0xff4);
    s.writeUInt16LE(somme(s.subarray(debut, debut + REMPLIS[numero])), debut + 0xff6);
    s.writeUInt32LE(0x08012025, debut + 0xff8);
    s.writeUInt32LE(i < 14 ? 6 : 7, debut + 0xffc);
  }
  // Ce que le jeu garde d'autre à côté des boîtes 20 à 22.
  s.fill(0x5a, 30 * SECTEUR, 30 * SECTEUR + 0xb0c);
  s.fill(0x5a, 31 * SECTEUR + 0xf80, 32 * SECTEUR);
  return s;
}

const voyageurs = (nombre: number, experience: number | null = null) =>
  Array.from({ length: nombre }, (_, i) => ({
    id: String(i),
    octets: pokemon(0x1000 + i).toString("base64"),
    experience,
  }));

describe("Radical Red", () => {
  it("est un hack sur GBA, avec ses propres réglages", () => {
    expect(rom.famille(CLE)).toBe("rr");
    expect(banque.sauvegardeDe(CLE)).toBe(gba);
    const ids = pourJeu("rr").flatMap((c: any) => c.options.map((o: any) => o.id));
    for (const presente of ["limites", "chromatiques", "MoveTutorMovesMod", "SwapTrainerMegaEvos"])
      expect(ids).toContain(presente);
    expect(deListe([], "rr").soins[13]).toEqual([20, 0]);
  });
  it("lit un Pokémon de l'équipe, et garde tout en le rangeant", () => {
    const lue = gba.lire(fabriquer([equipier(), equipier(5, INTERNE, true)]));
    expect(lue).toMatchObject({ etat: "lue", dresseur: "Zoé" });
    expect(lue.boites.length).toBe(25);
    expect(lue.equipe[0].length).toBe(58);
    const vu = (i: number) => gba.decrire(lue.equipe[i], { nom: "RR", fiche, langue: "fr" });
    expect(vu(0)).toMatchObject({
      espece: 1,
      surnom: "Pika",
      niveau: 5,
      experience: 134,
      talent: "T65",
      numeroNature: 0x12345678 % 25,
      objet: "Ultra Ball",
      ball: "Ultra Ball",
      niveauRencontre: 5,
      individuelles: [31, 0, 0, 0, 0, 12],
      effort: [1, 2, 3, 5, 6, 4],
      attaques: [
        { id: 33, nom: "Charge", pp: 42, ppMax: 42 },
        { id: 500, nom: "Force Ajoutée", pp: 14, ppMax: 14 },
      ],
    });
    expect(vu(1)).toMatchObject({ espece: 252, talent: "T84" });
  });
  it("compte les niveaux comme le jeu", () => {
    expect(points(8, 5)).toBe(134);
    expect(points(3, 5)).toBe(135);
    expect(points(6, 70)).toBe(276915);
    expect(points(7, 37)).toBe(50652);
    expect([6, 7, 8].map((c) => points(c, 100))).toEqual([600000, 1640000, 1059860]);
  });
  it("remplit les 25 boîtes sans toucher au reste, puis reprend tout", () => {
    const avant = fabriquer([equipier(), equipier(9)]);
    const { octets, poses } = gba.poser(avant, CLE, voyageurs(750));
    expect(poses.at(-1)).toEqual({ id: "749", refus: null, boite: 24, place: 29 });
    expect(gba.estIntacte(avant, octets, poses)).toBe(true);
    expect(octets.subarray(30 * SECTEUR, 30 * SECTEUR + 0xb0c).every((x: number) => x === 0x5a)).toBe(true);
    expect(octets.subarray(31 * SECTEUR + 0xf80).every((x: number) => x === 0x5a)).toBe(true);
    expect(gba.poser(octets, CLE, voyageurs(1)).poses[0].refus).toBe("plein");
    const partants = poses.map(({ id, boite, place }: any) => ({
      id,
      boite,
      place,
      octets: voyageurs(750)[Number(id)].octets,
    }));
    const repris = gba.retirer(octets, partants);
    expect(gba.estBienRetire(octets, repris.octets, repris.poses)).toBe(true);
    expect(repris.octets.equals(avant)).toBe(true);
  });
  it("reprend un Pokémon de l'équipe", () => {
    const avant = fabriquer([equipier(), equipier(9)]);
    const partant = { id: "a", boite: null, place: 0, octets: pokemon().toString("base64") };
    const { octets, poses } = gba.retirer(avant, [partant]);
    expect(poses[0].refus).toBe(null);
    expect(gba.estBienRetire(avant, octets, poses)).toBe(true);
    expect(gba.lire(octets).equipe.map((p: Buffer) => p.readUInt32LE(0))).toEqual([9]);
  });
  it("lit l'équipe, le sac et les badges en mémoire", async () => {
    const grande = Buffer.alloc(0x40000);
    const petite = Buffer.alloc(0x8000);
    petite.writeUInt32LE(0x0202552c, 0x5008);
    petite.writeUInt32LE(0x02024588, 0x500c);
    grande[0x24029] = 1;
    equipier(7, INTERNE, true).copy(grande, 0x24284);
    grande.writeUInt16LE(13, 0x3bb20);
    grande.writeUInt16LE(4, 0x3bb22);
    grande[0x2552c + 0xfe4] = 0b00101111;
    const jeu = creer(
      "rr",
      "BPRE",
      async (a: number, n: number) =>
        a >= 0x03000000
          ? petite.subarray(a - 0x03000000, a - 0x03000000 + n)
          : grande.subarray(a - 0x02000000, a - 0x02000000 + n),
      async (a: number, octets: Buffer) => octets.copy(grande, a - 0x02000000),
    );
    expect(await jeu.equipe(fiche)).toMatchObject([
      {
        espece: 252,
        niveau: 5,
        pv: 20,
        talent: 84,
        attaques: [
          { id: 33, pp: 40 },
          { id: 500, pp: 9 },
        ],
      },
    ]);
    expect(await jeu.sac()).toEqual([{ id: 13, n: 4 }]);
    const badges = await jeu.badges();
    // Morgane battue, pas encore Koga.
    expect(badges).toEqual([true, true, true, true, true, false, false, false]);
    expect(bossBattus("rr", badges)).toBe(5);
    expect(decrireBadges("rr", badges)[4]).toEqual({ type: "PSYCHIC", nom: "Morgane", pris: true });
    // Mort pour de bon : seuls ses PV changent.
    const [mort] = await jeu.equipe(fiche);
    expect(mort.pv).toBeGreaterThan(0);
    await jeu.mettreKo(mort);
    expect(await jeu.equipe(fiche)).toEqual([{ ...mort, pv: 0 }]);
  });
});
