import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { base, fausse, req } from "./aide";

const rom = req("../electron/lib/rom.cjs");

describe("ROM", () => {
  it("reconnaît les huit jeux", () => {
    for (const [t, j] of Object.entries<any>(rom.JEUX))
      expect(rom.analyser(fausse("j.3ds", { titre: BigInt("0x" + t) })).cle).toBe(j.cle);
    expect(rom.analyser(fausse("us.3ds")).cle).toBe("ultra-soleil");
    expect(rom.analyser(fausse("ul.cci", { titre: 0x00040000001b5100n })).cle).toBe("ultra-lune");
  });
  it("refuse avec un message clair", () => {
    expect(() => rom.analyser(fausse("c.3ds", { dechiffree: false }))).toThrow(/chiffrée/);
    expect(() => rom.analyser(fausse("t.3ds", { tronquee: true }))).toThrow(/incomplète/);
    expect(() => rom.analyser(fausse("y.cia"))).toThrow(/cia/);
    expect(() => rom.analyser("hack.bps")).toThrow(/patch/);
    expect(() => rom.analyser("Game.exe")).toThrow(/PC/);
  });
  it("repère une ROM remplacée", () => {
    const f = fausse("z.3ds");
    const j = rom.analyser(f);
    rom.controler(j);
    fausse("z.3ds", { titre: 0x00040000001b5100n });
    expect(() => rom.controler(j)).toThrow(/changé/);
  });
});

describe("Jeux libres", () => {
  const gba = (nom: string, code: string, titre = "", fin = 0) => {
    const b = Buffer.alloc(0x400, fin);
    b.write(titre.padEnd(12, "\0"), 0xa0, "latin1");
    b.write(code, 0xac, "latin1");
    b[0xb2] = 0x96;
    const f = path.join(base, nom);
    fs.writeFileSync(f, b);
    return f;
  };
  it("prend un hack GBA qui garde le code de l'original", () => {
    const x = rom.analyser(gba("Pokemon Unbound (v2.1) [FR].gba", "BPRE"));
    expect(x).toMatchObject({ libre: true, pokemon: true, nom: "Pokémon Unbound", titre: "BPRE" });
    expect(x.cle).toMatch(/^libre-gba-[0-9a-f]{12}$/);
    expect(x.famille).toBeUndefined();
    expect([rom.consoleDe(x.cle), rom.famille(x.cle), rom.estLibre(x.cle)]).toEqual(["gba", undefined, true]);
    expect(rom.estLibre("emeraude")).toBe(false);
    rom.controler(x);
  });
  it("donne une clé à chaque ROM, pas à chaque nom", () => {
    const cle = (...a: Parameters<typeof gba>) => rom.analyser(gba(...a)).cle;
    expect(cle("a.gba", "BPRE")).toBe(cle("b.gba", "BPRE"));
    expect(cle("a.gba", "BPRE")).not.toBe(cle("a.gba", "BPRE", "", 1));
  });
  it("accepte un code et un titre inconnus, sans les mettre dans un nom de fichier", () => {
    const x = rom.analyser(gba("(demo).gba", "../\0"));
    expect(x).toMatchObject({ titre: "LIBRE", nom: "(demo)", pokemon: false });
    expect(rom.analyser(gba("demo.gba", "ZZZZ", "POKEMON ROSE")).pokemon).toBe(true);
  });
  it("reconnaît à leur nom les hacks qui n'ont pas « Pokémon » dans le leur", () => {
    const oui = [
      "Radical Red 4.1.gba",
      "radicalred.gba",
      "Run_and_Bun v1.07.gba",
      "RunBun.gba",
      "Moémon Emerald.gba",
    ];
    expect(oui.filter((nom) => !rom.semblePokemon(nom))).toEqual([]);
    const non = ["Black Clover.gba", "Advance Wars.gba", "Golden Sun.gba"];
    expect(non.filter((nom) => rom.semblePokemon(nom))).toEqual([]);
    for (const nom of Object.values<string[]>(req("../electron/lib/romhacks.json")).flat())
      expect(rom.analyser(gba(`${nom} (v1).gba`, "ZZZZ"))).toMatchObject({ pokemon: true, nom });
  });
  it("accepte un titre 3DS inconnu, mais pas chiffré", () => {
    expect(rom.analyser(fausse("Fan.3ds", { titre: 1n }))).toMatchObject({
      libre: true,
      titre: "0000000000000001",
    });
    expect(() => rom.analyser(fausse("Fan.3ds", { titre: 1n, dechiffree: false }))).toThrow(/chiffrée/);
  });
  it("accepte un nom écrit par un Mac, où « é » prend deux caractères", () => {
    const nom = "Poke\u0301mon Radical Red.gba";
    expect(rom.analyser(gba(nom, "BPRE"))).toMatchObject({ pokemon: true, nom: "Pokémon Radical Red" });
  });
  it("accepte un fangame DS fait sans les outils de Nintendo", () => {
    const b = Buffer.alloc(0x400);
    b.writeUInt16LE(0xcf56, 0x15c);
    const f = path.join(base, "Fangame.nds");
    fs.writeFileSync(f, b);
    expect(rom.analyser(f)).toMatchObject({ libre: true, nom: "Fangame" });
    fs.writeFileSync(f, Buffer.alloc(0x400));
    expect(() => rom.analyser(f)).toThrow(/structure/);
  });
  it("se range après les autres jeux", () => {
    const { trier } = req("../electron/lib/ordre.cjs");
    const l = [{ cle: "libre-ds-0" }, { cle: "noir" }, { cle: "x" }];
    expect(trier(l, [], []).map((j: any) => j.cle)).toEqual(["x", "noir", "libre-ds-0"]);
  });
});

describe("Dossier de jeux", () => {
  const { parcourir, releve, deFichier } = req("../electron/lib/dossier.cjs");
  const poser = (f: string, pos: number, texte: string) => {
    const b = Buffer.alloc(0x200);
    const p = path.join(base, "jeux", f);
    b.write(texte, pos, "latin1");
    if (f.endsWith(".nds")) {
      b.write(f.startsWith("autre") ? "MARIO" : "POKEMON", 0, "latin1");
      b.writeUInt32LE(0x200, 0x80);
      b.writeUInt32LE(0x4000, 0x84);
    }
    if (f.toLowerCase().endsWith(".gba")) b[0xb2] = 0x96;
    if (/\.gbc?$/.test(f)) b.writeUInt16BE(0xceed, 0x104);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, b);
  };
  it("fouille les sous-dossiers et range par console", async () => {
    poser("a/b/c/jeu.nds", 0x0c, "CPUF");
    poser("GBA/x.GBA", 0xac, "BPEF");
    poser("GBA/hack.gba", 0xac, "BPEF");
    poser("r.gb", 0x134, "POKEMON RED");
    poser("o.gbc", 0x134, "POKEMON_GLDAAUF");
    poser("v.gb", 0x134, "POKEMON GREEN");
    poser("tetris.gb", 0x134, "TETRIS");
    poser("autre.nds", 0x0c, "AMCP");
    poser("s/Pokemon_Violet [01008F6008C5E000][v0].nsp", 0, "");
    poser("s/Pokemon Violet [01008F6008C5E800][v1].nsp", 0, "");
    poser("t.zip", 0, "");
    poser("Pokemon X.3ds", 0, "");
    poser("notes.txt", 0, "");
    const r = await parcourir(path.join(base, "jeux"));
    expect(r.autres.map((x: any) => [x.console, x.nom])).toEqual([
      ["switch", "Pokémon Violet"],
      ["gbc", "o"],
      ["gb", "Pokémon Vert"],
      ["gb", "r"],
    ]);
    expect([r.ignores, r.archives, r.doubles, r.roms.length]).toEqual([3, 1, 1, 2]);
    expect(r.roms.find((x: any) => !x.libre)).toMatchObject({ cle: "platine", famille: "pt", titre: "CPUF" });
    expect(r.soucis.map((x: any) => x.fichier)).toEqual(["Pokemon X.3ds"]);
  });
  it("nettoie les noms de fichiers", () =>
    expect(deFichier("C:/x/Pokemon_Noir (France) [b].nds")).toBe("Pokémon Noir"));
  it("voit qu'un jeu a été ajouté", async () => {
    const d = path.join(base, "jeux");
    const avant = await releve(d);
    poser("lisez.txt", 0, "");
    expect(await releve(d)).toBe(avant);
    poser("GBA/y.gba", 0xac, "BPRF");
    expect(await releve(d)).not.toBe(avant);
  });
  it("refuse un dossier absent", async () => {
    await expect(parcourir(path.join(base, "rien"))).rejects.toThrow(/introuvable/);
  });
});

describe("ROM au nom accentué", () => {
  const { nomSimple } = req("../electron/lib/melon.cjs");
  it("donne à melonDS un nom sans accent, sans toucher à la ROM", () => {
    const d = path.join(base, "noms");
    fs.mkdirSync(d, { recursive: true });
    const [simple, accent] = ["Noir (France).nds", "Pokémon Noir.nds"].map((n) => path.join(d, n));
    fs.writeFileSync(accent, "rom");
    expect(nomSimple(simple, d)).toBe(simple);
    const f = nomSimple(accent, d);
    expect(path.basename(f)).toBe("jeu.nds");
    expect(nomSimple(accent, d)).toBe(f);
    fs.rmSync(f);
    expect(fs.readFileSync(accent, "utf8")).toBe("rom");
  });
});
