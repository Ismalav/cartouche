import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
const req = createRequire(import.meta.url);
const gba = req("../electron/lib/sauvegarde-gba.cjs").inclement;
const banque = req("../electron/lib/banque.cjs");
const { creer } = req("../electron/lib/memoire-gba.cjs");
const { deListe } = req("../electron/lib/objets.cjs");
const { avecLimites, pourJeu } = req("../electron/lib/options.cjs");
const rom = req("../electron/lib/rom.cjs");
const CLE = "inclement-emerald";
const SECTEUR = 0x1000;
const REMPLIS = [0xf2c, 0xf80, 0xf80, 0xf80, 0x98c, ...Array(8).fill(0xf80), 0x7d0];
/** Le numéro d'une forme dans le jeu. */
const INTERNE = 1100;

const fiche = {
  internes: Object.assign(Array(1214).fill(0), { 25: 25, [INTERNE]: "479-2" }),
  especes: {
    25: {
      n: ["Pikachu", "Pikachu"],
      t: ["ELECTRIC"],
      s: [35, 55, 40, 50, 50, 90],
      c: 0,
      k: [9, 0, 275],
      g: 127,
    },
    479: {
      n: ["Motisma", "Rotom"],
      t: ["ELECTRIC"],
      s: [50, 50, 77, 95, 77, 91],
      c: 0,
      k: [26, 0, 0],
      g: 255,
    },
    "479-2": { n: ["Motisma", "Rotom"], t: ["WATER"], s: [50, 65, 107, 105, 107, 86], c: 0, k: [26], g: 255 },
  },
  attaques: { 33: ["Charge", "Tackle", "NORMAL", "PHYSICAL", 40, 100, 35] },
  talents: Array.from({ length: 278 }, (_, i) => [`T${i}`, `T${i}`]),
  objets: ["", "Master Ball", "Ultra Ball", "Great Ball", "Poké Ball"],
};

/** Niveau 10, troisième talent, nature Modeste, statistiques rangées dans l'ordre du jeu. */
function pokemon(pid = 0x12345678, espece = 25) {
  const p = Buffer.alloc(80);
  p.writeUInt32LE(pid, 0);
  p.writeUInt32LE(0x00cafe42, 4);
  p.fill(0xff, 8, 18);
  Buffer.from([0xca, 0xdd, 0xdf, 0xd5]).copy(p, 8); // Pika
  p.fill(0xff, 0x14, 0x1b);
  Buffer.from([0xd4, 0xe3, 0x1b]).copy(p, 0x14); // Zoé
  p.writeUInt16LE(espece, 0x20);
  p.writeUInt32LE(1000, 0x24);
  p[0x28] = 1;
  p.writeUInt16LE(4, 0x2a);
  p.writeUInt16LE(33, 0x2c);
  p[0x34] = 40;
  p[0x38 + 3] = 7;
  p[0x45] = 16;
  p.writeUInt16LE(5 | (15 << 10), 0x46);
  p.writeUInt32LE(31 | (12 << 15), 0x48);
  p[0x4c] = 2 << 5;
  let total = 0;
  for (let i = 0x20; i < 80; i += 2) total = (total + p.readUInt16LE(i)) & 0xffff;
  p.writeUInt16LE(total, 0x1c);
  return p;
}

const somme = (octets: Buffer) => {
  let total = 0;
  for (let i = 0; i < octets.length; i += 4) total = (total + octets.readUInt32LE(i)) >>> 0;
  return ((total >>> 16) + total) & 0xffff;
};

/** Deux sauvegardes dans le désordre, comme le jeu les écrit ; la seconde est la dernière. */
function fabriquer(equipe: Buffer[] = [], pv = 20, lettre = 0xff) {
  const s = Buffer.alloc(0x20010, 0xff);
  for (let i = 0; i < 28; i++) {
    const [debut, numero] = [i * SECTEUR, (i + 3) % 14];
    s.fill(0, debut, debut + SECTEUR);
    if (numero === 0) Buffer.from([0xd4, 0xe3, 0x1b, 0xff]).copy(s, debut);
    if (numero === 1) {
      s[debut + 0x234] = equipe.length;
      equipe.forEach((p, n) => {
        gba.fermer(p).copy(s, debut + 0x238 + 100 * n);
        s[debut + 0x238 + 100 * n + 0x55] = lettre;
        s.writeUInt16LE(pv, debut + 0x238 + 100 * n + 0x56);
      });
    }
    if (numero === 13) s.fill(0xff, debut + 0x8344 - 8 * 0xf80, debut + 0x83c2 - 8 * 0xf80);
    s.writeUInt16LE(numero, debut + 0xff4);
    s.writeUInt16LE(somme(s.subarray(debut, debut + REMPLIS[numero])), debut + 0xff6);
    s.writeUInt32LE(0x08012025, debut + 0xff8);
    s.writeUInt32LE(i < 14 ? 6 : 7, debut + 0xffc);
  }
  return s;
}
const voyageurs = (nombre: number) =>
  Array.from({ length: nombre }, (_, i) => ({
    id: String(i),
    octets: pokemon(0x1000 + i).toString("base64"),
    experience: null,
  }));

describe("Inclement Emerald", () => {
  it("est un hack d'Émeraude avec ses propres limites de niveau", () => {
    expect(rom.famille(CLE)).toBe("ie");
    expect(rom.aSaSauvegarde(CLE)).toBe(true);
    expect(banque.sauvegardeDe(CLE)).toBe(gba);
    expect(banque.sauvegardeDe("boundless-black-2")).not.toBe(gba);
    const ids = pourJeu("ie").flatMap((c: any) => c.options.map((o: any) => o.id));
    expect(ids).not.toContain("limites");
    expect(avecLimites({ limites: true }, "ie")).toBe(false);
    expect(avecLimites({ limites: true }, "e")).toBe(true);
  });
  it("sait ce que soignent ses objets", () => {
    expect(deListe([], "ie").soins[28]).toEqual([20, 0]);
    expect(deListe([], "ie").soins[13]).toBeUndefined();
    expect(deListe([], "e").soins[13]).toEqual([20, 0]);
  });
  it("chiffre et déchiffre dans tous les ordres", () => {
    for (let pid = 1; pid < 30; pid++)
      expect(gba.ouvrir(gba.fermer(pokemon(pid))).equals(pokemon(pid))).toBe(true);
  });
  it("lit l'équipe, et décrit talent, nature et formes", () => {
    const lue = gba.lire(fabriquer([pokemon(), pokemon(5, INTERNE)]));
    expect(lue).toMatchObject({ etat: "lue", dresseur: "Zoé" });
    expect(lue.boites.length).toBe(14);
    const vu = (i: number) => gba.decrire(lue.equipe[i], { nom: "IE", fiche, langue: "fr" });
    expect(vu(0)).toMatchObject({
      espece: 25,
      surnom: "Pika",
      niveau: 10,
      talent: "T275",
      nature: "Modeste",
      ball: "Poké Ball",
      dresseur: "Zoé",
      individuelles: [31, 0, 0, 0, 0, 12],
      effort: [0, 0, 0, 0, 0, 7],
      attaques: [{ nom: "Charge", pp: 40, ppMax: 42 }],
    });
    expect(vu(1)).toMatchObject({ espece: 479, forme: 2, types: ["WATER"], sexe: null });
    expect(banque.changements(vu(0), fiche, {}).talent).toBeNull();
  });
  it("pose à cheval sur deux secteurs, puis reprend", () => {
    const avant = fabriquer([pokemon()]);
    const { octets, poses } = gba.poser(avant, CLE, voyageurs(60));
    expect(poses.at(-1)).toEqual({ id: "59", refus: null, boite: 1, place: 29 });
    expect(gba.estIntacte(avant, octets, poses)).toBe(true);
    // L'ancienne sauvegarde et l'horloge restent telles quelles.
    expect(octets.subarray(0, 14 * SECTEUR).equals(avant.subarray(0, 14 * SECTEUR))).toBe(true);
    const partants = poses.map(({ id, boite, place }: any) => ({
      id,
      boite,
      place,
      octets: voyageurs(60)[Number(id)].octets,
    }));
    const repris = gba.retirer(octets, partants);
    expect(gba.estBienRetire(octets, repris.octets, repris.poses)).toBe(true);
    expect(repris.octets.equals(avant)).toBe(true);
  });
  it("garde un Pokémon en forme dans l'équipe, et laisse les lettres", () => {
    const [un, deux] = [pokemon(1), pokemon(2)];
    const retirer = (s: Buffer, place: number, p: Buffer) =>
      gba.retirer(s, [{ id: "0", boite: null, place, octets: p.toString("base64") }]);
    expect(retirer(fabriquer([un]), 0, un).poses[0].refus).toBe("dernier");
    expect(retirer(fabriquer([un, deux], 0), 0, un).poses[0].refus).toBe("dernier");
    expect(retirer(fabriquer([un, deux], 20, 0), 0, un).poses[0].refus).toBe("lettre");
    expect(retirer(fabriquer([un, deux]), 0, deux).poses[0].refus).toBe("change");
    const avant = fabriquer([un, deux]);
    const { octets, poses } = retirer(avant, 0, un);
    expect(gba.estBienRetire(avant, octets, poses)).toBe(true);
    expect(gba.lire(octets).equipe.map((p: Buffer) => p.equals(deux))).toEqual([true]);
  });
  it("refuse une sauvegarde coupée et reprend la précédente", () => {
    const s = fabriquer([pokemon()]);
    s[20 * SECTEUR + 5] ^= 1;
    expect(gba.lire(s).etat).toBe("lue");
    s[3 * SECTEUR + 5] ^= 1;
    expect(gba.lire(s).etat).toBe("illisible");
    expect(gba.poser(s, CLE, voyageurs(1)).octets).toBeNull();
    expect(gba.lire(Buffer.alloc(0x20000, 0xff)).etat).toBe("vide");
  });
  it("lit en mémoire l'équipe, le sac et les badges", async () => {
    const grande = Buffer.alloc(0x40000);
    const petite = Buffer.alloc(0x8000);
    const [deux, un] = [0x4000, 0x4000 + 0xfac];
    petite.writeUInt32LE(0x02000000 + un, 0x4b6c);
    petite.writeUInt32LE(0x02000000 + deux, 0x4b70);
    grande[0x25411] = 1;
    gba.fermer(pokemon(7, INTERNE)).copy(grande, 0x25414);
    grande[0x25414 + 0x54] = 10;
    grande.writeUInt16LE(30, 0x25414 + 0x56);
    grande.writeUInt16LE(30, 0x25414 + 0x58);
    grande.writeUInt16LE(28, un + 0xa84);
    grande.writeUInt16LE(3, un + 0xa86);
    grande.writeUInt16LE(0x0180, un + 0x1a04);
    const jeu = creer(
      "ie",
      "BPEE",
      async (a: number, n: number) =>
        a >= 0x03000000
          ? petite.subarray(a - 0x03000000, a - 0x03000000 + n)
          : grande.subarray(a - 0x02000000, a - 0x02000000 + n),
      async (a: number, octets: Buffer) => octets.copy(grande, a - 0x02000000),
    );
    expect(await jeu.equipe(fiche)).toMatchObject([{ espece: 479, forme: 2, nature: 15, niveau: 10 }]);
    expect(await jeu.sac()).toEqual([{ id: 28, n: 3 }]);
    expect((await jeu.badges()).filter(Boolean).length).toBe(2);
    // Mort pour de bon : seuls ses PV changent.
    const [mort] = await jeu.equipe(fiche);
    expect(mort.pv).toBeGreaterThan(0);
    await jeu.mettreKo(mort);
    expect(await jeu.equipe(fiche)).toEqual([{ ...mort, pv: 0 }]);
  });
});
