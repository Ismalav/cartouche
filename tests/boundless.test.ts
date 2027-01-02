import { createRequire } from "node:module";
import { expect, it } from "vitest";
const req = createRequire(import.meta.url);
const { traduire, DEFAUTS, reglesIronmon, pourJeu } = req("../electron/lib/options.cjs");
const { decrire } = req("../electron/lib/badges.cjs");
const rom = req("../electron/lib/rom.cjs");
const hacks = req("../electron/lib/hacks.json");
const { pourJava } = req("../electron/lib/fvx.cjs");
const { seuilShiny } = req("../electron/lib/suivi.cjs");

const niveau = (n: string) => reglesIronmon("bb2").find((x: any) => x.niveau === n).options;

it("ne remet pas les attaques récentes à une vieille génération", () => {
  const { fvx } = traduire(niveau("kaizo"), "bb2");
  expect(fvx.filter((x: string) => x.startsWith("Update") || x.includes("FASTEST_TEXT"))).toEqual([]);
  expect(traduire(niveau("kaizo"), "nb2").fvx).toContain("UpdateMovesToGeneration=6");
});

it("garde les Méga des boss, avec la bonne pierre", () => {
  const ids = pourJeu("bb2").flatMap((c: any) => c.options.map((o: any) => o.id));
  expect(ids).toContain("SwapTrainerMegaEvos");
  const avec = (TrainersMod: string, famille: string) =>
    traduire({ ...DEFAUTS, TrainersMod }, famille).fvx.includes("SwapTrainerMegaEvos=true");
  expect(avec("KEEP_THEMED", "bb2")).toBe(true);
  expect(avec("UNCHANGED", "bb2")).toBe(false);
  expect(avec("KEEP_THEMED", "nb2")).toBe(false);
});

it("connaît les champions et chaque Pokémon ajouté", () => {
  expect(decrire("bb2", []).length).toBe(8);
  const vrais = Object.values(hacks.IMWE.national);
  expect(new Set(vrais).size).toBe(376);
  expect(Math.min(...(vrais as number[]))).toBe(650);
});

it("laisse choisir un starter récent, seulement dans ce jeu", () => {
  const choix = { ...DEFAUTS, StartersMod: "CUSTOM", Starter1: 1025, Starter3: 906 };
  expect(traduire(choix, "bb2").cartouche).toContain("starters=1025,0,906");
  expect(() => traduire(choix, "nb2")).toThrow();
});

it("reconnaît un hack", () => {
  expect(rom.estHack("boundless-black-2")).toBe(true);
  expect(rom.estHack("noir2")).toBe(false);
});

it("randomise Renegade Platinum sans toucher à ses types ni à ses attaques récentes", () => {
  const ids = pourJeu("rp").flatMap((c: any) => c.options.map((o: any) => o.id));
  expect(ids).not.toContain("TypeEffectivenessMod");
  expect(ids).toContain("MoveTutorMovesMod");
  const kaizo = reglesIronmon("rp").find((x: any) => x.niveau === "kaizo").options;
  expect(traduire(kaizo, "rp").fvx.filter((x: string) => x.startsWith("Update"))).toEqual([]);
  expect(decrire("rp", []).length).toBe(8);
});

it("randomise Blaze Black 2 Redux avec ses 18 types", () => {
  const ids = pourJeu("bz").flatMap((c: any) => c.options.map((o: any) => o.id));
  expect(ids).toContain("TypeEffectivenessMod");
  // Redux donne déjà le Pokédex national au départ.
  expect(ids).not.toContain("NATIONAL_DEX_AT_START");
  const { fvx } = traduire(reglesIronmon("bz").find((x: any) => x.niveau === "kaizo").options, "bz");
  expect(fvx.filter((x: string) => x.startsWith("Update"))).toEqual([]);
  expect(fvx).toContain("tweak:FASTEST_TEXT=true");
  expect(decrire("bz", []).length).toBe(8);
  expect(seuilShiny("bz", "origine")).toBe(128);
  expect(rom.aSaSauvegarde("blaze-black-2-redux")).toBe(false);
});

it("garde les saisons quand seuls les niveaux sauvages changent", () => {
  const { fvx } = traduire({ ...DEFAUTS, WildLevelModifier: 10 }, "nb2");
  expect(fvx).toContain("UseTimeBasedEncounters=true");
  expect(traduire(DEFAUTS, "nb2").fvx).not.toContain("UseTimeBasedEncounters=true");
});

it("sépare les hacks qui ont leur propre sauvegarde", () => {
  expect(rom.estHack("renegade-platinum")).toBe(true);
  expect(rom.aSaSauvegarde("renegade-platinum")).toBe(false);
  expect(rom.aSaSauvegarde("boundless-black-2")).toBe(true);
});

it("compte un shiny sur 512 dans Renegade Platinum, sauf si la run choisit son taux", () => {
  expect(seuilShiny("rp", "origine")).toBe(128);
  expect(seuilShiny("rp", "4096")).toBe(16);
  expect(seuilShiny("pt", "origine")).toBe(8);
});

it("code pour Java les chemins qu'il ne saurait pas lire", () => {
  expect(pourJava("C:\\Jeux\\Pokémon.nds")).toBe("C:\\Jeux\\Pokémon.nds");
  const mac = "C:\\Jeux\\Poke\u0301mon + 1.nds";
  expect(decodeURIComponent(pourJava(mac).slice(5))).toBe(mac);
  expect(pourJava(mac)).not.toContain("+");
});
