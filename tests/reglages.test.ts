import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { base, req } from "./aide";

const qt = req("../electron/lib/qtconfig.cjs");
const { fenetre, programme } = req("../electron/lib/plateforme/index.cjs");
const options = req("../electron/lib/options.cjs");

describe("Réglages d'Azahar", () => {
  it("remplace sans perdre le reste", () => {
    const t = qt.appliquer("[UI]\nfullscreen\\default=true\nfullscreen=false\nautre=1\n", [
      ["UI", "fullscreen", "true"],
      ["Debugging", "enable_rpc_server", "true"],
    ]);
    expect(t).toContain("fullscreen\\default=false\nfullscreen=true\nautre=1");
    expect(t).toContain("[Debugging]\nenable_rpc_server\\default=false\nenable_rpc_server=true");
  });
  it("coupe la touche de chargement d'Azahar", () =>
    expect(qt.imposes()).toContainEqual(["UI", "Shortcuts\\Main%20Window\\Quick%20Load\\KeySeq", ""]));
  it("donne les touches sous le numéro que voit un programme Qt", () => {
    const CTRL = 16777249;
    const lignes = new Map(
      qt.commandes("clavier", { clavier: { button_a: CTRL } }).map(([, k, v]: string[]) => [k, v]),
    );
    expect(lignes.get("profiles\\1\\button_a")).toBe(`"code:${fenetre.toucheQt(CTRL)},engine:keyboard"`);
  });
  it("suit le système pour le plein écran", () => {
    const impose = qt.imposes().filter(([, k]: string[]) => k === "fullscreen");
    expect(impose).toEqual(programme.pleinEcranAzahar ? [] : [["UI", "fullscreen", "false"]]);
  });
  it("ne demande le plein écran à Azahar que là où il le faut", () => {
    const { args } = req("../electron/lib/azahar.cjs");
    expect(args("jeu.3ds", true)).toEqual(programme.pleinEcranAzahar ? ["-f", "jeu.3ds"] : ["jeu.3ds"]);
  });
});

it("préréglages valides", () => {
  for (const p of Object.values(options.PREREGLAGES)) expect(options.valider(p)).toEqual(p);
  expect(() => options.valider({ StartersMod: "x" })).toThrow();
});

describe("Options", () => {
  it("garde un préréglage écrit par une autre version", () => {
    const o = options.valider({ RandomizeWildPokemon: true, AncienneOption: 3 });
    expect(o.RandomizeWildPokemon).toBe(true);
    expect(o).not.toHaveProperty("AncienneOption");
    expect(o.portes).toBe("origine");
  });
  it("n'envoie que ce qui existe dans le jeu", () => {
    const o = options.valider({ TotemPokemonMod: "RANDOM", MoveTutorMovesMod: "RANDOM" });
    const dit = (f: string, x: string) => options.traduire(o, f).fvx.some((a: string) => a.startsWith(x));
    expect(dit("usum", "TotemPokemonMod")).toBe(true);
    expect(dit("xy", "TotemPokemonMod")).toBe(false);
    expect(dit("xy", "MoveTutorMovesMod")).toBe(false);
    expect(dit("oras", "MoveTutorMovesMod")).toBe(true);
  });
  it("refuse une association qui bloque le moteur", () =>
    expect(() =>
      options.traduire(options.valider({ BSTMod: "SHUFFLE", EvolutionsMod: "RANDOM" }), "xy"),
    ).toThrow());
  it("envoie les starters choisis, s'ils existent dans le jeu", () => {
    const o = options.valider({ StartersMod: "CUSTOM", Starter1: 5, Starter3: 722 });
    expect(options.traduire(o, "sm").cartouche).toContain("starters=5,0,722");
    expect(options.conflits(o, "xy")).toHaveLength(1);
    expect(() => options.traduire(o, "xy")).toThrow(/starters/);
    const garde = options.valider({ StartersMod: "CUSTOM", Starter1: -1, Starter2: 25 });
    expect(options.traduire(garde, "xy").cartouche).toContain("starters=-1,25,0");
    const autre = options.valider({ ...o, StartersMod: "RANDOM_BASIC" });
    expect(options.traduire(autre, "xy").cartouche.join()).not.toContain("starters");
  });
  it("prépare chaque préréglage pour chaque jeu", () => {
    for (const p of Object.values(options.PREREGLAGES))
      for (const f of ["xy", "oras", "sm", "usum"])
        expect(options.traduire(p, f).fvx.length).toBeGreaterThan(20);
  });
});

describe("Mes préréglages", () => {
  const mes = req("../electron/lib/prereglages.cjs");
  it("enregistre, renomme, ajoute et supprime", () => {
    const o = { StartersMod: "RANDOM_BASIC" };
    const id = mes.garder({ nom: "Vidéo", options: o });
    expect(() => mes.garder({ nom: "vidéo", options: {} })).toThrow(/déjà/);
    mes.garder({ id, nom: "Vidéo 1" });
    expect(mes.lister()[0]).toMatchObject({ nom: "Vidéo 1", options: o });
    expect(mes.ajouter({ nom: "Vidéo 1", options: options.valider(o) })).toBe(id);
    mes.ajouter({ nom: "Vidéo 1", options: options.valider({}) });
    expect(mes.lister().map((p: any) => p.nom)).toEqual(["Vidéo 1", "Vidéo 1 2"]);
    mes.supprimer(id);
    expect(mes.lister().length).toBe(1);
  });
});

describe("Codes à partager", () => {
  const { ecrireCode, lireCode, h16 } = req("../electron/lib/codes.cjs");
  it("n'a aucune empreinte en double", () => {
    const seuls = (l: string[]) => expect(new Set(l.map(h16)).size).toBe(l.length);
    seuls(options.TOUTES.map((d: any) => d.id));
    for (const d of options.TOUTES) if (d.choix) seuls(d.choix.map(([v]: string[]) => v));
  });
  it("rend chaque réglage à l'identique, même le plus rare", () => {
    for (const d of options.TOUTES)
      for (const v of d.choix
        ? d.choix.map(([x]: string[]) => x)
        : d.type === "oui"
          ? [true, false]
          : [d.min, d.max]) {
        const o = options.valider({ [d.id]: v });
        expect(lireCode(ecrireCode({ nom: "Été ★", options: o }))).toEqual({ nom: "Été ★", options: o });
      }
    for (const p of Object.values(options.PREREGLAGES))
      expect(lireCode(ecrireCode({ nom: "x", options: p })).options).toEqual(p);
  });
  it("supporte un copier-coller sale et ne contient jamais de seed", () => {
    const c = ecrireCode({ nom: "Chaos", options: options.PREREGLAGES.chaos, jeu: "y", seed: 123 } as any);
    expect(lireCode(`  ${c.slice(0, 40)}\n ${c.slice(40)} `)).toEqual({
      nom: "Chaos",
      options: options.PREREGLAGES.chaos,
    });
  });
  it("refuse un code abîmé", () => {
    const c = ecrireCode({ nom: "x", options: options.PREREGLAGES.leger });
    expect(() => lireCode(c.slice(0, -4))).toThrow(/abîmé/);
    expect(() => lireCode("bonjour")).toThrow(/CARTOUCHE-/);
    expect(() => lireCode(c.slice(0, 20) + (c[20] === "A" ? "B" : "A") + c.slice(21))).toThrow(/abîmé/);
  });
});

describe("Carte graphique", () => {
  const { choisir } = req("../electron/lib/carte.cjs");
  const v = (1 << 22) | (3 << 12);
  it("préfère la vraie carte à la puce du processeur", () =>
    expect(
      choisir([
        { version: v, genre: 1, nom: "Intel UHD" },
        { version: v, genre: 2, nom: "NVIDIA GeForce RTX 3060" },
      ]),
    ).toEqual({ rendu: "vulkan", numero: 1, nom: "NVIDIA GeForce RTX 3060", dediee: true }));
  it("passe en OpenGL sans Vulkan récent", () => {
    expect(choisir([]).rendu).toBe("opengl");
    expect(choisir([{ version: 1 << 22, genre: 2, nom: "x" }]).rendu).toBe("opengl");
  });
});

describe("Préréglages et codes", () => {
  const pr = req("../electron/lib/prereglages.cjs");
  const codes = req("../electron/lib/codes.cjs");
  const op = req("../electron/lib/options.cjs");
  const fvx = req("../electron/lib/fvx.cjs");
  it("modifie un préréglage fourni, puis rend l'original", () => {
    const avant = pr.lister().length;
    expect(pr.garder({ id: "leger", options: op.PREREGLAGES.chaos })).toBe("leger");
    const mien = pr.lister().find((x: any) => x.id === "leger");
    expect(mien.nom).toBe("Léger");
    expect(mien.options).toEqual(op.completer(op.PREREGLAGES.chaos));
    pr.garder({ id: "leger", nom: "Doux" });
    expect(
      pr
        .lister()
        .filter((x: any) => x.id === "leger")
        .map((x: any) => x.nom),
    ).toEqual(["Doux"]);
    pr.supprimer("leger");
    expect(pr.lister().length).toBe(avant);
    expect(() => pr.garder({ id: "toString", nom: "x" })).toThrow();
  });
  it("le même code donne les mêmes réglages, jamais le même hasard", () => {
    const c = codes.ecrireCode({ nom: "Vidéo", options: op.PREREGLAGES.chaos });
    const lu = codes.lireCode(c);
    expect(codes.ecrireCode({ nom: "Vidéo", options: op.PREREGLAGES.chaos })).toBe(c);
    expect(Object.keys(lu).sort()).toEqual(["nom", "options"]);
    expect(new Set(Array.from({ length: 50 }, () => String(fvx.nouvelleSeed()))).size).toBe(50);
  });
});

describe("Réglages automatiques", () => {
  const f = (o: any, j: string) => options.traduire(options.valider(o), j).fvx;
  it("garde les Méga attrapées et change l'introduction de X et Y", () => {
    const o = { RandomizeWildPokemon: true };
    expect(f(o, "xy")).toContain("RandomizeIntroMon=true");
    expect(f(o, "xy")).toContain("tweak:RETAIN_ALT_FORMES=true");
    expect(f(o, "usum")).not.toContain("RandomizeIntroMon=true");
    const rien = f({}, "xy");
    expect(rien).not.toContain("tweak:RETAIN_ALT_FORMES=true");
    expect(rien).not.toContain("RandomizeIntroMon=true");
  });
});

it("règle le taux de shiny", () => {
  const args = (o: any) => options.traduire(options.valider(o), "usum").cartouche;
  expect(args({ chromatiques: "32" }).join(" ")).toContain("32");
  expect(args({})).toEqual(args({ chromatiques: "origine" }));
});

it("garde l'image d'origine, et un réglage par jeu", () => {
  const { graphismesDe, reglerGraphismes } = req("../electron/appli/graphismes.cjs");
  const origine = { nettete: 1, filtre: "aucun", contours: 0 };
  expect(graphismesDe("y")).toEqual(origine);
  reglerGraphismes("y", { nettete: 4 });
  reglerGraphismes("y", { contours: 2 });
  expect(graphismesDe("y")).toEqual({ nettete: 4, filtre: "aucun", contours: 2 });
  expect(graphismesDe("soleil")).toEqual(origine);
  expect(() => reglerGraphismes("y", { nettete: 5 })).toThrow();
});

describe("shaders d'Azahar", () => {
  const { reparerShaders } = req("../electron/lib/azahar.cjs");
  it("n'efface que ceux du jeu dont le chargement a été coupé", () => {
    const d = path.join(base, "shaders");
    const p = path.join(d, "vulkan", "pipeline");
    const t = path.join(d, "vulkan", "transferable");
    for (const x of [p, t]) fs.mkdirSync(x, { recursive: true });
    const [soleil, rubis] = ["00040000001B5000", "000400000011C400"];
    for (const j of [soleil, rubis]) {
      fs.writeFileSync(path.join(p, `${j}-1.bin`), "x");
      fs.writeFileSync(path.join(t, `${j}_fs.vkch`), "x");
    }
    expect(reparerShaders(d, soleil)).toBe(false);
    fs.writeFileSync(path.join(p, `${soleil}-loading.flag`), "");
    expect(reparerShaders(d, soleil)).toBe(true);
    expect([...fs.readdirSync(p), ...fs.readdirSync(t)]).toEqual([`${rubis}-1.bin`, `${rubis}_fs.vkch`]);
  });
});

describe("Volume", () => {
  const { appuisPour } = qt;
  it("garde les trois anciens niveaux", () => {
    expect([20, 45, 100].map(appuisPour)).toEqual([13, 21, 32]);
    expect(appuisPour(0)).toBe(0);
  });
});

it("lit ce que Windows note d'un arrêt, sans le nom du joueur", () => {
  const { lireEvenements } = req("../electron/lib/plateforme/windows/plantage.cjs");
  const xml =
    "<EventData><Data Name='AppName'>azahar.exe</Data><Data Name='ModuleName'>C:\\Users\\Camille\\nvoglv64.dll</Data><Data Name='ExceptionCode'>80000003</Data></EventData>";
  expect(lireEvenements(xml)).toEqual([
    { programme: "azahar.exe", module: "nvoglv64.dll", code: "80000003" },
  ]);
});
