import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
const req = createRequire(import.meta.url);
const gba = req("../electron/lib/sauvegarde-gba.cjs").wishes;
const banque = req("../electron/lib/banque.cjs");
const serre = req("../electron/lib/serre.cjs");
const { bossBattus, decrire: decrireBadges } = req("../electron/lib/badges.cjs");
const { BOSS } = req("../electron/lib/boss.cjs");
const { creer } = req("../electron/lib/memoire-gba.cjs");
const { deListe } = req("../electron/lib/objets.cjs");
const { pourJeu } = req("../electron/lib/options.cjs");
const rom = req("../electron/lib/rom.cjs");
const CLE = "wishes";
const SECTEUR = 0x1000;
const REMPLIS = [0xf44, 0xf80, 0xf80, 0xf80, 0xefc, ...Array(8).fill(0xf80), 0x960];
/** Calderuff, une espèce inventée par l'auteur du jeu. */
const INTERNE = 1607;

const fiche = {
  internes: Object.assign(Array(1610).fill(0), { 25: 25, [INTERNE]: 1034 }),
  especes: {
    25: {
      n: ["Pikachu", "Pikachu"],
      t: ["ELECTRIC"],
      s: [35, 55, 40, 50, 50, 90],
      c: 0,
      k: [9, 0, 31],
      g: 127,
    },
    1034: { n: ["Calderuff", "Calderuff"], t: ["FIRE"], s: [90, 110, 90, 60, 60, 80], c: 0, k: [22], g: 127 },
  },
  attaques: { 33: ["Charge", "Tackle", "NORMAL", "PHYSICAL", 40, 100, 35] },
  talents: Array.from({ length: 320 }, (_, i) => [`T${i}`, `T${i}`]),
  objets: ["", "Poké Ball", "Great Ball", "Ultra Ball"],
};

function signer(p: Buffer) {
  let total = 0;
  for (let i = 0x20; i < 80; i += 2) total = (total + p.readUInt16LE(i)) & 0xffff;
  p.writeUInt16LE(total, 0x1c);
  return p;
}

/** Chaque champ serré a des voisins remplis : type Téracristal, fin du surnom, pattes, Pokémon Obscur. */
function pokemon(pid = 0x12345678, espece = 25, talentDonne = 0) {
  const p = Buffer.alloc(80);
  p.writeUInt32LE(pid, 0);
  p.writeUInt32LE(0x00cafe42, 4);
  p.fill(0xff, 8, 18);
  Buffer.from([0xca, 0xdd, 0xdf, 0xd5]).copy(p, 8); // Pika
  p[0x12] = 2 | (4 << 3);
  p[0x13] = 2;
  p.fill(0xff, 0x14, 0x1b);
  Buffer.from([0xd4, 0xe3, 0x1b]).copy(p, 0x14); // Zoé
  p.writeUInt16LE(espece | (17 << 11), 0x20);
  p.writeUInt16LE(3, 0x22);
  p.writeUInt32LE((1000 | (0xff << 21)) >>> 0, 0x24);
  p[0x28] = 1;
  p.writeUInt16LE(2 | (0xff << 6), 0x2a);
  p.writeUInt16LE(33 | (5 << 11), 0x2c);
  p[0x34] = 40 | 0x80;
  p[0x3b] = 7;
  p.writeUInt16LE(talentDonne, 0x3e);
  p.writeUInt32LE(0x1f | (3 << 10), 0x40);
  p[0x45] = 211;
  p.writeUInt16LE(5 | (3 << 7), 0x46);
  p.writeUInt32LE(31 | (12 << 15), 0x48);
  p.writeUInt32LE((3 << 27) | (2 << 29), 0x4c);
  return signer(p);
}

const somme = (octets: Buffer) => {
  let total = 0;
  for (let i = 0; i < octets.length; i += 4) total = (total + octets.readUInt32LE(i)) >>> 0;
  return ((total >>> 16) + total) & 0xffff;
};

/** Deux sauvegardes dans le désordre, comme le jeu les écrit ; la seconde est la dernière. */
function fabriquer(equipe: Buffer[] = []) {
  const s = Buffer.alloc(0x20010, 0xff);
  for (let i = 0; i < 28; i++) {
    const [debut, numero] = [i * SECTEUR, (i + 3) % 14];
    s.fill(0, debut, debut + SECTEUR);
    if (numero === 0) Buffer.from([0xd4, 0xe3, 0x1b, 0xff]).copy(s, debut);
    if (numero === 1) {
      s[debut + 0x234] = equipe.length;
      equipe.forEach((p, n) => {
        gba.fermer(p).copy(s, debut + 0x238 + 100 * n);
        s[debut + 0x238 + 100 * n + 0x55] = 0xff;
        s.writeUInt16LE(20, debut + 0x238 + 100 * n + 0x56);
      });
    }
    // Un Pokémon mis de côté par une fusion, après les boîtes.
    if (numero === 13) s.fill(0x5a, debut + 0x83d0 - 8 * 0xf80, debut + 0x960);
    s.writeUInt16LE(numero, debut + 0xff4);
    s.writeUInt16LE(somme(s.subarray(debut, debut + REMPLIS[numero])), debut + 0xff6);
    s.writeUInt32LE(0x08012025, debut + 0xff8);
    s.writeUInt32LE(i < 14 ? 6 : 7, debut + 0xffc);
  }
  return s;
}

const voyageurs = (nombre: number, experience: number | null = null) =>
  Array.from({ length: nombre }, (_, i) => ({
    id: String(i),
    octets: pokemon(0x1000 + i).toString("base64"),
    experience,
  }));

describe("Wishes of Tomorrow", () => {
  it("est un hack sur GBA, avec ses propres réglages", () => {
    expect(rom.famille(CLE)).toBe("wt");
    expect(banque.sauvegardeDe(CLE)).toBe(gba);
    const ids = pourJeu("wt").flatMap((c: any) => c.options.map((o: any) => o.id));
    for (const absente of ["limites", "chromatiques", "MoveTutorMovesMod", "MoveTutorsCompatibilityMod"])
      expect(ids).not.toContain(absente);
    expect(ids).toContain("SwapTrainerMegaEvos");
    expect(deListe([], "wt").soins[819]).toEqual([120, 0]);
    expect(deListe([], "wt").soins[816]).toEqual([0, 1]);
  });
  it("lit les champs serrés d'un Pokémon", () => {
    const lue = gba.lire(fabriquer([pokemon(), pokemon(5, INTERNE, 300)]));
    expect(lue).toMatchObject({ etat: "lue", dresseur: "Zoé" });
    expect(lue.boites.length).toBe(14);
    const vu = (i: number) => gba.decrire(lue.equipe[i], { nom: "WT", fiche, langue: "fr" });
    expect(vu(0)).toMatchObject({
      espece: 25,
      surnom: "Pika",
      niveau: 10,
      experience: 1000,
      talent: "T31",
      numeroNature: (0x12345678 % 25) ^ 4,
      objet: "Ultra Ball",
      ball: "Great Ball",
      niveauRencontre: 5,
      individuelles: [31, 0, 0, 0, 0, 12],
      effort: [0, 0, 0, 0, 0, 7],
      attaques: [{ nom: "Charge", pp: 40, ppMax: 42 }],
    });
    expect(vu(1)).toMatchObject({ espece: 1034, types: ["FIRE"], talent: "T300" });
  });
  it("reconnaît les shinys tirés et ceux que le jeu a voulus", () => {
    const shiny = pokemon((((0x00ca ^ 0xfe42 ^ 0x1234) << 16) | 0x1234) >>> 0);
    expect(serre.lire(shiny).eclat).toBe(0);
    expect(serre.lire(pokemon()).eclat).toBe(0xffff);
    shiny[0x1f] |= 0x40;
    expect(serre.lire(shiny).eclat).toBe(0xffff);
  });
  it("change l'expérience sans toucher à la fin du surnom", () => {
    const avant = pokemon();
    const apres = serre.avecExperience(avant, 8000);
    expect(serre.lire(apres).experience).toBe(8000);
    expect(apres.readUInt32LE(0x24) >>> 21).toBe(avant.readUInt32LE(0x24) >>> 21);
  });
  it("remplit les 14 boîtes sans toucher aux fusions, puis reprend tout", () => {
    const avant = fabriquer([pokemon()]);
    const { octets, poses } = gba.poser(avant, CLE, voyageurs(420));
    expect(poses.at(-1)).toEqual({ id: "419", refus: null, boite: 13, place: 29 });
    expect(gba.estIntacte(avant, octets, poses)).toBe(true);
    expect(gba.poser(octets, CLE, voyageurs(1)).poses[0].refus).toBe("plein");
    const partants = poses.map(({ id, boite, place }: any) => ({
      id,
      boite,
      place,
      octets: voyageurs(420)[Number(id)].octets,
    }));
    const repris = gba.retirer(octets, partants);
    expect(gba.estBienRetire(octets, repris.octets, repris.poses)).toBe(true);
    expect(repris.octets.equals(avant)).toBe(true);
  });
  it("vérifie chaque bloc jusqu'à sa vraie fin", () => {
    for (const numero of [0, 4, 13]) {
      const s = fabriquer([pokemon()]);
      const debut = (14 + ((numero + 11) % 14)) * SECTEUR;
      s[debut + REMPLIS[numero] - 1] ^= 1;
      expect(gba.lire(s).etat).toBe("lue");
      s[debut - 14 * SECTEUR + REMPLIS[numero] - 1] ^= 1;
      expect(gba.lire(s).etat).toBe("illisible");
    }
  });
  it("suit l'histoire aux dresseurs battus, et lit l'équipe et le sac", async () => {
    const grande = Buffer.alloc(0x40000);
    const petite = Buffer.alloc(0x8000);
    const un = 0x10000;
    petite.writeUInt32LE(0x02000000 + un, 0x523c);
    petite.writeUInt32LE(0x02000000 + un - 0x85e0, 0x5240);
    grande.writeUInt32LE(0xabcd1234, un - 0x85e0 + 0xc488);
    grande[0x31ee9] = 1;
    const brut = Buffer.alloc(100);
    gba.fermer(pokemon(7, INTERNE)).copy(brut);
    brut[0x54] = 22;
    brut.writeUInt16LE(70, 0x56);
    brut.writeUInt16LE(70, 0x58);
    brut.copy(grande, 0x32148);
    grande.writeUInt16LE(28, un + 0x560);
    grande.writeUInt16LE(3 ^ 0x1234, un + 0x562);
    for (const n of [265, 889, 866]) grande[un + 0x1310 + (n >> 3)] |= 1 << (n & 7);
    const jeu = creer(
      "wt",
      "BPEE",
      async (a: number, n: number) =>
        a >= 0x03000000
          ? petite.subarray(a - 0x03000000, a - 0x03000000 + n)
          : grande.subarray(a - 0x02000000, a - 0x02000000 + n),
      async (a: number, octets: Buffer) => octets.copy(grande, a - 0x02000000),
    );
    expect(await jeu.equipe(fiche)).toMatchObject([{ espece: 1034, niveau: 22, pv: 70, talent: 22 }]);
    expect(await jeu.sac()).toEqual([{ id: 28, n: 3 }]);
    const badges = await jeu.badges();
    expect(badges).toEqual([true, true, true, ...Array(7).fill(false)]);
    expect(bossBattus("wt", badges)).toBe(3);
    const decrits = decrireBadges("wt", badges);
    expect(decrits.length).toBe(BOSS.wt.length - 1);
    expect(decrits[9]).toEqual({ type: "DRAGON", nom: "Mutrid Alpha", pris: false });
    // Mort pour de bon : seuls ses PV changent.
    const [mort] = await jeu.equipe(fiche);
    expect(mort.pv).toBeGreaterThan(0);
    await jeu.mettreKo(mort);
    expect(await jeu.equipe(fiche)).toEqual([{ ...mort, pv: 0 }]);
  });
});
