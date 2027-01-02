import { describe, expect, it } from "vitest";
import { base, req } from "./aide";

describe("Fiche", () => {
  const s = req("../electron/lib/suivi.cjs");
  const { trier, JEUX } = req("../electron/lib/memoire.cjs");
  const { plan } = req("../electron/lib/plan.cjs");
  const p = (x: any) => ({
    pid: 1,
    espece: 1,
    forme: 0,
    pv: 20,
    niveau: 5,
    stats: [20, 1, 1, 1, 1, 1],
    nature: 0,
    talent: 0,
    attaques: [],
    oeuf: false,
    ...x,
  });
  it("connaît les types", () => {
    expect(s.efficacite("FIRE", ["GRASS", "STEEL"])).toBe(4);
    expect(s.efficacite("GROUND", ["FLYING", "ROCK"])).toBe(0);
    expect(s.efficacite("FAIRY", ["FIRE"])).toBe(0.5);
  });
  it("montre la forme prise au combat", () => {
    const especes = {
      6: { t: ["FIRE", "FLYING"], a: [[1, 33]] },
      "6-1": { t: ["FIRE", "DRAGON"], a: [] },
      351: { t: ["NORMAL"], a: [[1, 33]] },
    };
    expect(s.ficheDe({ especes }, { espece: 6, forme: 1 })).toEqual({ t: ["FIRE", "DRAGON"], a: [[1, 33]] });
    expect(s.ficheDe({ especes }, { espece: 351, forme: 2 }).t).toEqual(["WATER"]);
    expect(s.ficheDe({ especes }, { espece: 6, forme: 9 })).toBe(especes[6]);
  });
  it("compte chaque mort une seule fois", () => {
    const m = s.nouvelle();
    expect(s.tombes({ equipe: [p({ pv: 0 })] }, m, [])).toEqual([]);
    s.tombes({ equipe: [p({})] }, m, []);
    expect(s.tombes({ equipe: [p({ pv: 0 })] }, m, []).length).toBe(1);
    expect(s.tombes({ equipe: [p({ pv: 0 })] }, m, [1])).toEqual([]);
  });
  it("ne relève pas un mort, sauf si l'équipe n'a plus personne debout", () => {
    const [un, deux] = [p({ pid: 1 }), p({ pid: 2 })];
    expect(s.releves({ equipe: [un, deux] }, [1])).toEqual({ aTerre: [un], tousMorts: false });
    expect(s.releves({ equipe: [un, deux] }, [1, 2])).toEqual({ aTerre: [], tousMorts: true });
    expect(s.releves({ equipe: [un, deux], combat: {} }, [1]).aTerre).toEqual([]);
    const [ninjask, munja] = [p({ pid: 3, espece: 291 }), p({ pid: 3, espece: 292 })];
    expect(s.releves({ equipe: [ninjask, munja] }, [s.identite(munja)]).aTerre).toEqual([munja]);
  });
  it("sait quand la run est finie", () => {
    expect(s.fini({ equipe: [p({ pv: 0 }), p({ pv: 3 })] })).toBe(false);
    expect(s.fini({ equipe: [p({ pv: 0 }), p({ oeuf: true })] })).toBe(true);
    expect(s.fini({ equipe: [] })).toBe(false);
  });
  it("lit un combat, et s'arrête à la copie de la liste", () => {
    const c = JEUX.xy.combat;
    const b = Buffer.alloc(580 * 5);
    const poser = (i: number, e: number) => {
      const o = i * 580;
      b.writeUInt16LE(e, o);
      b.writeUInt16LE(20, o + 2);
      b.writeUInt16LE(9, o + 4);
      b[o + 12] = 5;
      b.fill(6, o + 0xf8, o + 0xff);
      b.writeUInt16LE(10, o + 0x10a);
      b[o + 0x10c] = 34;
      b[o + 0x10d] = 35;
      b.writeUInt16LE(42, o + 0x142);
      b[o + 0x147] = i;
    };
    [1, 7, 1, 7].forEach((e, i) => poser(i, e));
    const r = trier(b, c, [p({})]);
    expect(r.eux.map((x: any) => x.espece)).toEqual([7]);
    expect(r.moi[0].pv).toBe(9);
    expect(r.eux[0]).toMatchObject({ forme: 1, talent: 42 });
    expect(trier(b, c, [p({ espece: 4 })])).toBe(null);
    b[12] = 200;
    expect(trier(b, c, [p({})])).toBe(null);
  });
  it("lit le lieu, et sait si le combat est sauvage", async () => {
    const rpc = req("../electron/lib/rpc.cjs");
    const memoire = req("../electron/lib/memoire.cjs");
    const vraie = rpc.lireMemoire;
    let ram: Record<number, Buffer> = {};
    rpc.lireMemoire = async (a: number, n: number) =>
      Buffer.concat([ram[a] ?? Buffer.alloc(0), Buffer.alloc(n)], n);
    const { xy, usum } = memoire.JEUX;
    const carte = (numero: number, position: number) => {
      const b = Buffer.alloc(14);
      b.writeUInt16LE(numero);
      b.writeFloatLE(position, 2);
      b.writeFloatLE(position, 10);
      return b;
    };
    const liste = (pas: number, places: number[]) => {
      const b = Buffer.alloc(pas * 24);
      places.forEach((place, i) => {
        b.writeUInt16LE([1, 7][i], place * pas);
        b.writeUInt16LE(20, place * pas + 2);
        b.writeUInt16LE(9, place * pas + 4);
        b[place * pas + 12] = 5;
        b.fill(6, place * pas + 0xf8, place * pas + 0xff);
        b.writeUInt16LE(10, place * pas + 0x10a);
        b[place * pas + 0x10c] = 34;
        b[place * pas + 0x10d] = 35;
      });
      return b;
    };
    try {
      ram = { [xy.lieu]: carte(8, 0), [usum.lieu]: carte(16, 500) };
      expect(await memoire.lieu("xy")).toBe(8);
      expect(await memoire.lieu("usum")).toBe(16);
      ram = { [usum.lieu]: carte(16, 0) };
      expect(await memoire.lieu("usum")).toBe(null); // en combat, cette mémoire sert à autre chose
      const [herbes, dresseurs] = xy.combat.listes;
      ram = { [herbes]: liste(580, [0, 1]) };
      expect((await memoire.combat("xy", [p({})])).sauvage).toBe(true);
      ram = { [dresseurs]: liste(580, [0, 1]) };
      expect((await memoire.combat("xy", [p({})])).sauvage).toBe(false);
    } finally {
      rpc.lireMemoire = vraie;
    }
  });
  it("compte un combat de dresseur une seule fois", () => {
    const m = s.nouvelle();
    const c = { moi: [], eux: [] };
    const lire = (combat: any, sauvage: boolean) => s.contreDresseur(combat, sauvage, m);
    expect([lire(c, true), lire(c, true), lire(null, false)]).toEqual([false, false, false]);
    expect([lire(c, false), lire(c, false), lire(c, false)]).toEqual([false, true, false]);
    lire(null, false);
    expect([lire(c, false), lire(c, false)]).toEqual([false, true]);
  });
  it("nomme l'image du Pokémon", () => {
    const d = { especes: {}, attaques: {}, talents: {} };
    const vue = s.decrire(
      { equipe: [p({ espece: 25, forme: 1, femelle: true })], combat: null },
      d,
      false,
      s.nouvelle(),
    );
    expect(vue.moi.image).toBe("25-1-1-0");
    expect(vue.ennemi).toBe(null);
  });
  it("détaille chaque Pokémon pour la fiche", () => {
    const vol = {
      n: ["Vol", "Fly"],
      t: ["FIRE", "FLYING"],
      s: [1, 1, 1, 1, 1, 1],
      l: 0,
      a: [
        [1, 1],
        [8, 2],
        [8, 1],
      ],
      e: [16],
    };
    const d = {
      especes: { 6: vol, 25: vol },
      attaques: { 1: ["Charge", "Tackle", "NORMAL", "PHYSICAL", 40, 100, 35] },
      talents: {},
    };
    const combat = { moi: [p({ espece: 6 })], eux: [p({ espece: 25, pv: 0 }), p({ espece: 25, pv: 5 })] };
    const vue = s.decrire({ equipe: [p({ espece: 6 })], combat }, d, true, s.nouvelle(), {
      famille: "usum",
      rencontres: { 25: { fois: 2, avant: 4, attaques: [1], marques: [0, 0, 0, 0, 0, 0] } },
    });
    expect(vue.moi.niveaux).toEqual([8]);
    expect(vue.moi.defenses[0]).toEqual(["ROCK", 4]);
    expect(vue.moi.defenses.at(-1)).toEqual(["GROUND", 0]);
    expect(vue.moi.defenses.some((x: any) => x[1] === 1)).toBe(false);
    expect(vue.ennemi.equipe).toEqual([false, true]);
    expect(vue.ennemi.vues).toEqual(["Charge"]);
  });
  it("lit les badges et les cristaux des épreuves", () => {
    const b = req("../electron/lib/badges.cjs");
    const { BOSS } = req("../electron/lib/boss.cjs");
    expect(b.bits(Buffer.from([5])).slice(0, 4)).toEqual([true, false, true, false]);
    const sac = Buffer.alloc(35 * 4);
    [807, 813].forEach((id, i) => sac.writeUInt32LE(id | (1 << 10), i * 4));
    const pris = b.depuisSac("usum", sac);
    expect(pris.filter(Boolean).length).toBe(2);
    expect(b.bossBattus("usum", pris)).toBe(2);
    expect(b.bossBattus("usum", Array(12).fill(true))).toBe(13);
    expect(b.bossBattus("hgss", Array(16).fill(true))).toBe(8);
    for (const [famille, types] of Object.entries<string>(b.ARENES)) {
      const l = b.decrire(famille, []);
      expect(l.length).toBe(types.split(" ").length);
      expect(l.slice(0, 8).every((x: any) => x.nom && !x.pris)).toBe(true);
      expect(b.bossBattus(famille, Array(l.length).fill(true))).toBeLessThanOrEqual(BOSS[famille].length);
    }
  });
  it("retient la dernière attaque reçue", () => {
    const m = s.nouvelle();
    const d = { attaques: { 1: ["", "", "FIRE", "PHYSICAL"], 2: ["", "", "NORMAL", "STATUS"] } };
    const tour = (pv: number, a: number, b: number) =>
      s.noterCoup(
        {
          moi: [{ pv, boosts: [], attaques: [] }],
          eux: [
            {
              pv: 9,
              boosts: [],
              attaques: [
                { id: 1, pp: a },
                { id: 2, pp: b },
              ],
            },
          ],
        },
        d,
        m,
      );
    tour(20, 5, 5);
    tour(20, 4, 5);
    tour(12, 4, 5);
    expect(m.coup).toEqual({ id: "1", degats: 8 });
    tour(12, 4, 4);
    tour(9, 4, 4);
    expect(m.coup.degats).toBe(8);
    s.noterCoup(null, d, m);
    expect(m.coup).toBe(null);
  });
  it("note les Pokémon sauvages vus à chaque endroit", () => {
    const m = s.nouvelle();
    const lieux: any = {};
    const face = (espece: number, niveau: number) => ({ moi: [p({})], eux: [p({ espece, niveau })] });
    const voir = (nom: string | null, combat: any, sauvage: boolean) =>
      s.noterLieu(lieux, nom, combat, sauvage, m);
    expect(voir("Route 201", face(16, 3), true)).toBe(false); // une seule lecture ne suffit pas
    expect(voir("Route 201", face(16, 3), true)).toBe(true);
    expect(voir("Route 201", face(16, 3), true)).toBe(false);
    voir("Route 201", null, false);
    voir("Route 201", face(25, 9), false);
    voir("Route 201", face(25, 9), false);
    voir(null, face(25, 9), true);
    voir(null, face(25, 9), true);
    expect(lieux).toEqual({ "Route 201": { 16: [3] } });
  });
  it("se souvient des adversaires et de leurs attaques", () => {
    const m = s.nouvelle();
    const r: any = {};
    const at = (id: number, pp: number) => ({ id, pp, ppMax: 15 });
    const face = (espece: number, niveau: number, attaques: any[]) => ({
      moi: [p({ pid: 1 })],
      eux: [p({ pid: 9, espece, niveau, attaques })],
    });
    const fin = () => {
      for (let i = 0; i < 3; i++) s.rencontrer(r, null, m);
    };
    s.rencontrer(r, face(145, 21, [at(9, 15), at(8, 15)]), m);
    expect(r[145]).toMatchObject({ fois: 1, niveau: 21, avant: null, attaques: [] });
    expect(s.rencontrer(r, face(145, 21, [at(9, 14), at(8, 15)]), m)).toBe(true);
    expect(s.rencontrer(r, face(145, 21, [at(9, 14), at(8, 15)]), m)).toBe(false);
    expect(r[145].attaques).toEqual([9]);
    expect(r[145].fois).toBe(1);
    s.rencontrer(r, null, m);
    s.rencontrer(r, face(145, 21, []), m);
    expect(r[145].fois).toBe(1);
    fin();
    s.rencontrer(r, face(145, 48, [at(7, 14)]), m);
    expect(r[145]).toMatchObject({ fois: 2, niveau: 48, avant: 21, attaques: [7, 9], debut: [9] });
    s.rencontrer(r, face(145, 48, [at(7, 14)]), s.nouvelle());
    expect(r[145].fois).toBe(2); // reprise en plein combat
  });
  it("attend de voir l'adversaire agir après un K.O.", () => {
    const m = s.nouvelle();
    const rencontres: any = {};
    const eux = (...pv: number[]) => ({
      moi: [p({ pid: 1 })],
      eux: pv.map((v, i) => p({ pid: 10 + i, espece: 100 + i, niveau: 20, pv: v, attaques: [] })),
    });
    s.rencontrer(rencontres, eux(50, 60, 70), m);
    s.rencontrer(rencontres, eux(0, 60, 70), m);
    expect(Object.keys(rencontres)).toEqual(["100"]); // le deuxième n'est peut-être pas celui qui entre
    s.rencontrer(rencontres, eux(0, 60, 40), m);
    expect(Object.keys(rencontres)).toEqual(["100", "102"]);
    s.rencontrer(rencontres, eux(0, 60, 0), m);
    expect(Object.keys(rencontres)).toEqual(["100", "101", "102"]); // il n'en reste qu'un
  });
  it("compte les soins du sac", () => {
    const { compter } = req("../electron/lib/objets.cjs");
    expect(
      compter(
        [
          { id: 17, n: 3 },
          { id: 23, n: 1 },
          { id: 1, n: 9 },
        ],
        { 17: [20, 0], 23: [255, 1] },
        100,
      ),
    ).toEqual({ pv: 160, objets: 4, etats: 1 });
  });
  it("refuse un nom d'image inventé", async () => {
    const mo = req("../electron/lib/modeles.cjs");
    const j = { cle: "y", chemin: "absent.3ds" };
    expect(await mo.image(base, j, "xy", "../../a")).toBe(null);
    expect(await mo.image(base, j, "xy", "25-0-0-0")).toBe(null);
    mo.arreter();
  });
  it("compte les espèces d'après la table du jeu", () => {
    const { nombre, ARCHIVES } = req("../electron/lib/modele/index.cjs");
    expect(nombre({ length: 4 * 808 + 2 * 1100 }, 1 + 9 * 1100, ARCHIVES.usum)).toBe(807);
  });
  it("place la fiche au-dessus du petit écran", () => {
    const r = plan(1920, 1080, "large", true);
    expect(r.trou).toBe(true);
    expect(r.fiche.x).toBeGreaterThan(1400);
    expect(r.fiche.h).toBeLessThan(600);
    expect(plan(1920, 1080, "cote", true).jeu.l).toBe(1440);
    expect(plan(1920, 1080, "large", false).fiche).toBe(null);
  });
});

it("remet à l'endroit les dessins couchés de la génération 7", () => {
  const { decoder } = req("../electron/lib/dessin.cjs");
  const d = Buffer.alloc(4096 + 0x28);
  d.write("FLIM", 4096);
  d[d.length - 6] = 7;
  d.writeUInt16LE(0xf801, 0); // rouge, premier point rangé : en bas à gauche
  d.writeUInt16LE(0x003f, 2); // bleu, le suivant : juste au-dessus
  const { l, h, px } = decoder(d);
  expect([l, h]).toEqual([1, 2]);
  expect([...px]).toEqual([0, 0, 255, 255, 255, 0, 0, 255]);
});
