import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { base, req } from "./aide";

const hack = req("../electron/lib/sauvegarde-hack.cjs");
const banque = req("../electron/lib/banque.cjs");
const page = req("../electron/appli/banque.cjs");
const fichiers = req("../electron/appli/fichiers-pk.cjs");
const CLE = "boundless-black-2";
const COPIE = 0xc5000;

const crc = (octets: Buffer) => {
  let c = 0xffff;
  for (const x of octets) {
    c ^= x << 8;
    for (let i = 0; i < 8; i++) c = (c & 0x8000 ? (c << 1) ^ 0x1021 : c << 1) & 0xffff;
  }
  return c;
};
/** Les blocs de Noir 2 que Cartouche ne lit pas. */
const DU_MILIEU =
  "19500:a8 19600:1338 1aa00:7c4 1b200:d54 1c000:94 1c100:658 1c800:a94 1d300:1ac 1d500:3ec 1d900:5c 1da00:1e0 1dc00:a8 1dd00:460 1e200:1400 1f700:2a4 1fa00:e0 1fb00:34c 1ff00:4e0 20400:f8 20500:2fc 20800:94 20900:35c 20d00:1d4 20f00:1e0 21100:f0 21200:1b4 21400:4dc 21900:34 21a00:3c 21b00:1ac 21d00:b90 22900:ac 22a00:850 23300:284 23600:10 23700:a8 23800:16c 23a00:80 23b00:fc 23c00:16a8 25300:498 25800:60 25900:fc 25a00:3e4 25e00:f0"
    .split(" ")
    .map((bloc, i) => [...bloc.split(":").map((x) => parseInt(x, 16)), 28 + i]);
/** La fin d'un Pokémon de l'équipe, avec ses PV, chiffrée par son pid. */
function chiffrerPv(pid: number, pv: number) {
  const fin = Buffer.alloc(84);
  fin.writeUInt16LE(pv, 6);
  let x = pid;
  for (let i = 0; i < 84; i += 2) {
    x = (Math.imul(x, 0x41c64e6d) + 0x6073) >>> 0;
    fin.writeUInt16LE(fin.readUInt16LE(i) ^ (x >>> 16), i);
  }
  return fin;
}
/** Une sauvegarde fabriquée, sans rien du jeu : seulement ses blocs et leurs sommes. */
function fabriquer(equipe: Buffer[] = [], pv: number[] = []) {
  const s = Buffer.alloc(0x100000, 0xff);
  const boites = Array.from({ length: 40 }, (_, n) => [
    n < 24 ? 0x400 + n * 0x1000 : 0x25f00 + (n - 24) * 0x1000,
    0xff0,
    n < 24 ? 1 + n : 49 + n,
  ]);
  const blocs = [
    ...boites,
    [0, 0x3e0, 0],
    [0x18400, 0x9ec, 25],
    [0x18e00, 0x534, 26],
    [0x19400, 0xb0, 27],
    [0x35f00, 0x290, 89],
    ...DU_MILIEU,
  ];
  for (const copie of [0, COPIE]) {
    s.fill(0, copie, copie + 0x362c4);
    s.writeUInt32LE(6, copie + 0x18e00);
    s.writeUInt32LE(equipe.length, copie + 0x18e04);
    equipe.forEach((p, i) => {
      const ici = copie + 0x18e08 + 220 * i;
      hack.fermer(p).copy(s, ici);
      chiffrerPv(p.readUInt32LE(0), pv[i] ?? 0).copy(s, ici + 136);
    });
    s.write("Zoé", copie + 0x19404, "utf16le");
    s.write("BOÎTE 25", copie + 0x35f00, "utf16le");
    for (let i = 0; i < 24; i++) s[copie + 0x3c4 + i] = i;
    for (let i = 0; i < 16; i++) s[copie + 0x36180 + i] = (i + 8) % 16;
    for (const [debut, taille, rang] of blocs) {
      const c = crc(s.subarray(copie + debut, copie + debut + taille));
      s.writeUInt16LE(c, copie + debut + taille + 2);
      s.writeUInt16LE(c, copie + 0x36200 + 2 * rang);
    }
    s.writeUInt32LE(0x31053527, copie + 0x362bc);
    s.writeUInt16LE(crc(s.subarray(copie + 0x36200, copie + 0x362b4)), copie + 0x362c2);
  }
  s.fill(0, 0x80000, 0x80100);
  s.write("B2DEXEXT", 0x80000);
  s.writeUInt32LE(0x80, 0x8000c);
  hack.empreinte(s).copy(s, 0x80034);
  hack.sceau(s, 0x80000).copy(s, 0x80054);
  return s;
}
/** Poussacha (906, sous un autre numéro dans le hack), niveau 5. */
const national = req("../electron/lib/hacks.json").IMWE.national;
const interne = Number(Object.keys(national).find((n) => national[n] === 906));
function pokemon(pid = 0x12345678, experience = 135) {
  const p = Buffer.alloc(136);
  p.writeUInt32LE(pid, 0);
  p.writeUInt16LE(interne, 8);
  p.writeUInt32LE(experience, 0x10);
  p[0x15] = 300 & 0xff;
  p.writeUInt16LE(33, 0x28);
  p[0x30] = 35;
  p.writeUInt32LE(31 | (7 << 15), 0x38);
  p[0x41] = 3;
  p[0x83] = 4;
  let total = 0;
  for (let i = 8; i < 136; i += 2) total = (total + p.readUInt16LE(i)) & 0xffff;
  p.writeUInt16LE(total, 6);
  return p;
}
const fiche = {
  especes: {
    906: { n: ["Poussacha", "Poussacha"], t: ["GRASS"], s: [40, 61, 54, 45, 45, 65], l: 0, h: [65, 300, 0] },
  },
  attaques: { 33: ["Charge", "Charge", "NORMAL", "PHYSICAL", 40, 100, 35] },
  talents: Array.from({ length: 315 }, (_, i) => [`T${i}`, `T${i}`]),
  objets: ["", "Master Ball", "Hyper Ball", "Super Ball", "Poké Ball"],
};
const cadre = { cle: CLE, fiche, zones: [], langue: "fr" };
const voyageur = (p: Buffer, plus = {}) => ({
  id: "0",
  octets: p.toString("base64"),
  niveau: 5,
  experience: null,
  ...plus,
});

describe("Sauvegarde de Boundless Black 2", () => {
  it("chiffre et déchiffre dans tous les ordres", () => {
    for (let i = 0; i < 32; i++) {
      const p = pokemon((i << 13) | 5);
      expect(hack.ouvrir(hack.fermer(p)).equals(p)).toBe(true);
    }
  });
  it("lit l'équipe, les 40 boîtes et les Pokémon ajoutés", () => {
    const lue = hack.lire(fabriquer([pokemon()]));
    expect(lue).toMatchObject({ etat: "lue", dresseur: "Zoé" });
    expect(lue.boites.length).toBe(40);
    expect(lue.boites[24].nom).toBe("BOÎTE 25");
    expect(hack.decrire(lue.equipe[0], cadre)).toMatchObject({
      espece: 906,
      nom: "Poussacha",
      niveau: 5,
      talent: "T300",
      nature: "Rigide",
      ball: "Poké Ball",
      individuelles: [31, 0, 0, 0, 0, 7],
      attaques: [{ nom: "Charge", ppMax: 35 }],
    });
  });
  it("lit le décor des boîtes d'origine et des boîtes ajoutées", () => {
    const { boites } = hack.lire(fabriquer());
    expect([23, 24, 39].map((n) => boites[n].fond)).toEqual([23, 8, 7]);
  });
  it("reconnaît une sauvegarde vide ou abîmée, et se sert de la copie", () => {
    expect(hack.lire(Buffer.alloc(0x100000, 0xff)).etat).toBe("vide");
    const abimee = fabriquer([pokemon()]);
    abimee[0x500] ^= 1;
    expect(hack.lire(abimee).equipe.length).toBe(1);
    expect(hack.poser(abimee, CLE, [voyageur(pokemon())]).octets).toBe(null);
    abimee[COPIE + 0x500] ^= 1;
    expect(hack.lire(abimee).etat).toBe("illisible");
  });
  it("pose aux premières places libres, dans les deux copies, sans toucher au reste", () => {
    const avant = fabriquer([pokemon()]);
    const { octets, poses } = hack.poser(avant, CLE, [
      voyageur(pokemon()),
      voyageur(pokemon(99), { niveau: 20 }),
    ]);
    expect(poses.map((x: any) => [x.refus, x.boite, x.place])).toEqual([
      [null, 0, 0],
      [null, 0, 1],
    ]);
    expect(hack.estIntacte(avant, octets, poses)).toBe(true);
    const [premier, second] = hack.lire(octets).boites[0].places;
    expect(premier.equals(pokemon())).toBe(true);
    expect(hack.decrire(second, cadre).niveau).toBe(20);
    octets[0x19410] ^= 1;
    expect(hack.estIntacte(avant, octets, poses)).toBe(false);
  });
  it("refait l'empreinte que le jeu vérifie, et n'écrit pas si elle ne correspondait déjà plus", () => {
    const avant = fabriquer();
    const { octets } = hack.poser(avant, CLE, [voyageur(pokemon())]);
    expect(octets.subarray(0x80034, 0x80054).equals(avant.subarray(0x80034, 0x80054))).toBe(false);
    expect(octets.subarray(0x80034, 0x80054).equals(hack.empreinte(octets))).toBe(true);
    avant[0x80034] ^= 1;
    expect(hack.poser(avant, CLE, [voyageur(pokemon())])).toEqual({ octets: null, poses: [] });
  });
  it("refuse un Pokémon illisible et des boîtes pleines", () => {
    const abime = pokemon();
    abime[20] ^= 1;
    expect(hack.poser(fabriquer(), CLE, [voyageur(abime)])).toMatchObject({
      octets: null,
      poses: [{ refus: "illisible" }],
    });
    const tous = Array.from({ length: 1201 }, (_, i) => voyageur(pokemon(i + 1)));
    const { poses } = hack.poser(fabriquer(), CLE, tous);
    expect(poses[1199]).toMatchObject({ boite: 39, place: 29 });
    expect(poses[1200].refus).toBe("plein");
  }, 60000);
  it("enlève une place de boîte dans les deux copies, comme si elle n'avait jamais servi", () => {
    const vide = fabriquer([pokemon()]);
    const { octets: pleine } = hack.poser(vide, CLE, [voyageur(pokemon(7)), voyageur(pokemon(9))]);
    const partant = { id: "a", boite: 0, place: 0, octets: pokemon(7).toString("base64") };
    const { octets, poses } = hack.retirer(pleine, [partant]);
    expect(poses).toEqual([{ id: "a", refus: null, boite: 0, place: 0 }]);
    expect(hack.estBienRetire(pleine, octets, poses)).toBe(true);
    const [premier, second] = hack.lire(octets).boites[0].places;
    expect(premier).toBe(null);
    expect(second.equals(pokemon(9))).toBe(true);
    expect(octets.subarray(0x80034, 0x80054).equals(hack.empreinte(octets))).toBe(true);
    // La place est de nouveau libre pour le prochain envoi.
    expect(hack.poser(octets, CLE, [voyageur(pokemon(11))]).poses[0]).toMatchObject({ boite: 0, place: 0 });
    octets[0x19410] ^= 1;
    expect(hack.estBienRetire(pleine, octets, poses)).toBe(false);
  });
  it("enlève de l'équipe et resserre les rangs, mais garde un Pokémon en forme", () => {
    const partant = (pid: number, place: number) => ({
      id: String(place),
      boite: null,
      place,
      octets: pokemon(pid).toString("base64"),
    });
    const avant = fabriquer([pokemon(1), pokemon(2), pokemon(3)], [0, 20, 30]);
    const { octets, poses } = hack.retirer(avant, [partant(1, 0), partant(2, 1)]);
    expect(poses.map((pose: any) => pose.refus)).toEqual([null, null]);
    expect(hack.estBienRetire(avant, octets, poses)).toBe(true);
    expect(hack.lire(octets).equipe.map((p: Buffer) => p.readUInt32LE(0))).toEqual([3]);
    expect(hack.retirer(octets, [partant(3, 0)])).toMatchObject({
      octets: null,
      poses: [{ refus: "dernier" }],
    });
    // Le premier est K.O. : sans les deux autres, il ne resterait personne.
    const { poses: tous } = hack.retirer(avant, [partant(2, 1), partant(3, 2)]);
    expect(tous.map((pose: any) => [pose.place, pose.refus])).toEqual([
      [2, null],
      [1, "dernier"],
    ]);
  });
  it("n'enlève rien si le Pokémon a changé de place ou si la sauvegarde n'est pas sûre", () => {
    const avant = fabriquer([pokemon(1), pokemon(2)], [20, 20]);
    const partant = { id: "a", boite: null, place: 0, octets: pokemon(2).toString("base64") };
    expect(hack.retirer(avant, [partant])).toMatchObject({ octets: null, poses: [{ refus: "change" }] });
    expect(hack.retirer(avant, [{ ...partant, boite: 3 }]).poses[0].refus).toBe("change");
    avant[0x80034] ^= 1;
    expect(hack.retirer(avant, [partant])).toEqual({ octets: null, poses: [] });
  });
  it("suit les six courbes d'expérience", () => {
    const cent = [1000000, 600000, 1640000, 1059860, 800000, 1250000];
    cent.forEach((total, courbe) => {
      expect(hack.points(courbe, 100)).toBe(total);
      for (let n = 1; n <= 100; n++) expect(hack.niveauDe(courbe, hack.points(courbe, n))).toBe(n);
    });
  });
});

it("garde un Pokémon de hack lisible sans sa run", async () => {
  fs.rmSync(path.join(base, "banque.json"), { force: true });
  const vu = hack.decrire(pokemon(), cadre);
  banque.ranger([
    { octets: vu.octets, generation: 5, jeu: CLE, run: "partie", nomRun: "Run 1", date: 1, propre: null, vu },
  ]);
  const { boites } = await page.relire();
  expect(boites[0].places[0]).toMatchObject({ nom: "Poussacha", monde: CLE, venu: { run: "Run 1" } });
  // Refusé avant même de demander où ranger les fichiers.
  await expect(fichiers.choisirPuisExporter(0, 0)).rejects.toThrow("ne s'exporte pas");
});
