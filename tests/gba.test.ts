import { describe, expect, it } from "vitest";
import { req } from "./aide";

describe("Game Boy Advance", () => {
  const { dechiffrer, decrire, creer, formeAuCombat, JEUX } = req("../electron/lib/memoire-gba.cjs");
  const { placer } = req("../electron/lib/plan.cjs");
  const { ORDRES } = req("../electron/lib/memoire.cjs");
  const mgba = req("../electron/lib/mgba.cjs");
  const PID = 0x12345678;
  const OT = 0x00c0ffee;
  /** Un Pokémon chiffré comme dans le jeu. */
  const pokemon = (espece: number, niveau: number) => {
    const clair = Buffer.alloc(48);
    clair.writeUInt16LE(espece, 0);
    clair.writeUInt16LE(139, 2);
    clair.writeUInt16LE(33, 12);
    clair[20] = 35;
    clair.writeUInt32LE(0x80000000, 40);
    const b = Buffer.alloc(100);
    b.writeUInt32LE(PID, 0);
    b.writeUInt32LE(OT, 4);
    let s = 0;
    for (let i = 0; i < 48; i += 2) s = (s + clair.readUInt16LE(i)) & 0xffff;
    b.writeUInt16LE(s, 0x1c);
    const o = ORDRES[PID % 24];
    for (let i = 0; i < 4; i++) clair.copy(b, 32 + Number(o[i]) * 12, i * 12, (i + 1) * 12);
    for (let i = 32; i < 80; i += 4) b.writeUInt32LE((b.readUInt32LE(i) ^ PID ^ OT) >>> 0, i);
    b[0x54] = niveau;
    b.writeUInt16LE(20, 0x56);
    b.writeUInt16LE(21, 0x58);
    return b;
  };
  const donnees = { internes: { 277: 252 }, especes: { 252: { k: [65, 34], g: 31 } }, attaques: {} };
  it("déchiffre un Pokémon et retrouve son vrai numéro", () => {
    const p = decrire(dechiffrer(pokemon(277, 5)), donnees);
    expect(p).toMatchObject({ espece: 252, niveau: 5, pv: 20, objet: 139, talent: 34 });
    expect(p.attaques).toEqual([{ id: 33, pp: 35, plus: 0 }]);
  });
  it("montre un shiny selon le taux choisi", () => {
    const { decrire: vue, nouvelle } = req("../electron/lib/suivi.cjs");
    const especes = { 25: { n: ["Pikachu", "Pikachu"], t: ["ELECTRIC"], s: [35, 55, 40, 50, 50, 90] } };
    const p = { ...decrire(dechiffrer(pokemon(277, 5)), donnees), espece: 25, attaques: [], eclat: 1500 };
    const image = (chromatiques?: string) =>
      vue({ equipe: [p] }, { especes, attaques: {}, talents: {} }, true, nouvelle(), {
        famille: "e",
        chromatiques,
      }).moi.image;
    expect(image()).toBe("25-0-0-0");
    expect(image("512")).toBe("25-0-0-0");
    expect(image("32")).toBe("25-0-0-1");
  });
  it("met à terre un Pokémon mort pour de bon", async () => {
    const grande = Buffer.alloc(0x40000);
    grande[JEUX.e.nombre - 0x2000000] = 1;
    pokemon(277, 5).copy(grande, JEUX.e.equipe - 0x2000000);
    const jeu = creer(
      "e",
      "BPEF",
      async (a: number, n: number) => grande.subarray(a - 0x2000000, a - 0x2000000 + n),
      async (a: number, octets: Buffer) => octets.copy(grande, a - 0x2000000),
    );
    const [mort] = await jeu.equipe(donnees);
    await jeu.mettreKo(mort);
    expect(await jeu.equipe(donnees)).toEqual([{ ...mort, pv: 0 }]);
  });
  it("reconnaît la forme de Morphéo à son type", () => {
    const normal = { t: ["NORMAL"] };
    expect([0, 10, 11, 15].map((type) => formeAuCombat(351, [type, type], normal))).toEqual([0, 1, 2, 3]);
    expect(formeAuCombat(351, [10, 10], { t: ["FIRE"] })).toBe(0);
    expect(formeAuCombat(4, [10, 10], normal)).toBe(0);
  });
  it("refuse un Pokémon abîmé ou absent", () => {
    const b = pokemon(277, 5);
    b[40] ^= 1;
    expect(dechiffrer(b)).toBe(null);
    expect(dechiffrer(Buffer.alloc(100))).toBe(null);
  });
  it("lit l'équipe, le sac chiffré, les badges et le lieu", async () => {
    for (const famille of ["e", "frlg"]) {
      const j = JEUX[famille];
      const grande = Buffer.alloc(0x40000);
      const petite = Buffer.alloc(0x8000);
      const G = (a: number) => a - 0x2000000;
      grande[G(j.nombre)] = 1;
      pokemon(277, 7).copy(grande, G(j.equipe));
      // La langue déplace le pointeur : il n'est pas à sa place habituelle.
      const partie = 0x2030000;
      petite.writeUInt32LE(partie, 0x5d90);
      petite.writeUInt32LE(partie - j.ecart, 0x5d94);
      grande.writeUInt32LE(0xabcd1234, G(partie - j.ecart + j.cle));
      grande.writeUInt16LE(13, G(partie + j.soins[0]));
      grande.writeUInt16LE(5 ^ 0x1234, G(partie + j.soins[0]) + 2);
      grande[G(partie) + 4] = 3;
      grande[G(partie) + 5] = 19;
      grande[G(partie + j.badges)] = famille === "e" ? 0x80 : 0x01;
      const lire = async (a: number, n: number) =>
        a < 0x3000000
          ? grande.subarray(a - 0x2000000, a - 0x2000000 + n)
          : petite.subarray(a - 0x3000000, a - 0x3000000 + n);
      const m = creer(famille, famille === "e" ? "BPEF" : "BPRF", lire);
      expect((await m.equipe(donnees)).map((x: any) => [x.espece, x.niveau])).toEqual([[252, 7]]);
      expect(await m.sac()).toEqual([{ id: 13, n: 5 }]);
      expect(await m.badges()).toEqual([true, false, false, false, false, false, false, false]);
      expect(await m.lieu()).toBe(3 * 256 + 19);
    }
  });
  it("garde l'image en 3:2, avec ou sans la fiche", () => {
    expect(placer(1920, 1080, { console: "gba", fiche: false }).jeu).toEqual({
      x: 150,
      y: 0,
      l: 1620,
      h: 1080,
    });
    const p = placer(1920, 1080, { console: "gba", fiche: true });
    expect(p.jeu.l / p.jeu.h).toBeCloseTo(1.5, 2);
    expect(p.jeu.x + p.jeu.l).toBeLessThanOrEqual(p.fiche.x);
  });
  it("écrit le script automatique comme Qt le lit, même avec un accent", () => {
    const x = mgba.scriptAuto("C:/Été/cartouche.lua");
    expect(x.startsWith('"@Variant(\\x0\\x0\\x0\\x7f')).toBe(true);
    expect(x).toContain("\\xc3\\x89");
  });
  it("coupe la pause automatique et place les touches", () => {
    const r = mgba.reglages({ filtre: "bicubique" }, "C:/run");
    expect(r["ports.qt"]).toMatchObject({
      pauseOnFocusLost: 0,
      resampleVideo: 1,
      savegamePath: "C:/run/saves",
    });
    expect(Object.keys(r["gba.input.QT_K"])).toHaveLength(10);
  });
  it("prend la fenêtre, l'effet et les touches comme ce système les donne", () => {
    const { fenetre, paquets, programme } = req("../electron/lib/plateforme/index.cjs");
    const r = mgba.reglages({ filtre: "mmpx", touches: { clavier: { button_a: 16777249 } } }, "/run");
    expect(r["ports.qt"].fullscreen).toBe(programme.pleinEcranMgba);
    expect(r["ports.qt"].shader).toMatch(new RegExp(`/${paquets.mgba.effets}/mmpx\\.shader$`));
    expect(r["gba.input.QT_K"].keyA).toBe(fenetre.toucheQt(16777249));
    expect(mgba.env).toMatchObject(programme.envMgba);
  });
  describe("pendant que le jeu touche à un Pokémon", () => {
    const refuses: [string, (b: Buffer) => void][] = [
      ["plus de PV que son maximum", (b) => b.writeUInt16LE(22, 0x56)],
      ["aucun PV maximum", (b) => b.writeUInt32LE(0, 0x56)],
      ["une statistique impossible", (b) => b.writeUInt16LE(1000, 0x5e)],
      ["un statut impossible", (b) => b.writeUInt32LE(0x1000, 0x50)],
      ["un niveau impossible", (b) => (b[0x54] = 101)],
    ];
    it.each(refuses)("refuse %s", (_, abimer) => {
      const b = pokemon(277, 5);
      abimer(b);
      expect(dechiffrer(b)).toBe(null);
    });
    /** « etats » : ce que chaque lecture de l'équipe trouve. Le dernier reste. */
    const suivie = (etats: Buffer[][]) => {
      let lectures = 0;
      const m = creer("e", "BPEF", async (a: number, n: number) => {
        if (a === JEUX.e.nombre) return Buffer.from([2]);
        return Buffer.concat(etats[Math.min(lectures++, etats.length - 1)]).subarray(0, n);
      });
      return { m, lectures: () => lectures };
    };
    const bon = pokemon(277, 5);
    const touche = Buffer.from(bon);
    touche[40] ^= 1;
    it("relit l'équipe au lieu de la raccourcir", async () => {
      const { m, lectures } = suivie([
        [bon, touche],
        [bon, bon],
      ]);
      expect(await m.equipe(donnees)).toHaveLength(2);
      expect(lectures()).toBe(2);
    });
    it("s'arrête à une place vide sans relire, et n'insiste pas sans fin", async () => {
      const vide = suivie([[bon, Buffer.alloc(100)]]);
      expect(await vide.m.equipe(donnees)).toHaveLength(1);
      expect(vide.lectures()).toBe(1);
      const fige = suivie([[bon, touche]]);
      expect(await fige.m.equipe(donnees)).toHaveLength(1);
      expect(fige.lectures()).toBe(6);
    });
  });
});
