import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { base, req } from "./aide";

const runs = req("../electron/lib/runs.cjs");
const relance = req("../electron/lib/relance.cjs");

describe("Isolation des runs", () => {
  const titre = "00040000001B5000";
  const creer = (id: string, contenu: string) => {
    const m = path.join(runs.dossierMod(id, titre), "romfs");
    fs.mkdirSync(m, { recursive: true });
    fs.writeFileSync(path.join(m, "a"), contenu);
    return runs.enregistrer({
      id,
      jeu: "ultra-soleil",
      titre,
      nom: id,
      mod: runs.empreinteMod(id, titre),
      temps: 0,
      creee: 1,
    });
  };
  const poser = (r: any, n: number) => {
    const f = runs.fichierEtat(r, n);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, "CST");
    runs.noterEtat(r, n, null);
  };
  let a: any;
  let b: any;
  beforeAll(() => {
    a = creer("run-a", "un");
    b = creer("run-b", "deux");
    poser(a, 1);
  });
  it("donne une empreinte différente à chaque mod", () => expect(a.mod).not.toBe(b.mod));
  it("accepte la sauvegarde de la même run", () => expect(runs.verifierEtat(a, 1).run).toBe("run-a"));
  it("refuse une sauvegarde copiée d'une autre run", () => {
    fs.cpSync(path.join(base, "runs/run-a/emplacements"), path.join(base, "runs/run-b/emplacements"), {
      recursive: true,
    });
    fs.cpSync(path.join(base, "runs/run-a/user/states"), path.join(base, "runs/run-b/user/states"), {
      recursive: true,
    });
    expect(() => runs.verifierEtat(b, 1)).toThrow(/autre version/);
  });
  it("oublie la reprise quand son fichier disparaît ou quand le joueur la supprime", () => {
    const run = runs.modifier("run-a", { reprise: true });
    expect(runs.reprisePresente(run)).toBe(false);
    poser(run, runs.REPRISE);
    expect(runs.reprisePresente(run)).toBe(true);
    runs.supprimerEtat(run, runs.REPRISE);
    expect(runs.obtenir("run-a").reprise).toBe(false);
  });
  it("recharge la sauvegarde la plus récente, sans compter celle de la reprise", () => {
    const run = creer("run-recente", "trois");
    expect(runs.derniereSauvegarde(run)).toBe(null);
    for (const [n, date] of [
      [1, 3000],
      [3, 2000],
      [10, 4000],
    ] as const) {
      poser(run, n);
      const fiche = path.join(path.dirname(runs.imageEtat(run.id, n)), `${n}.json`);
      fs.writeFileSync(fiche, JSON.stringify({ ...JSON.parse(fs.readFileSync(fiche, "utf8")), date }));
    }
    expect(runs.derniereSauvegarde(run)).toBe(1);
    fs.rmSync(runs.dossier(run.id), { recursive: true });
  });
  it("renomme une sauvegarde sans la rendre illisible", () => {
    runs.renommerEtat(a, 1, "  Avant l'arène  ");
    expect(runs.emplacements(a)[0].nom).toBe("Avant l'arène");
    expect(runs.verifierEtat(a, 1)).toBeTruthy();
    runs.renommerEtat(a, 1, " ");
    expect(runs.emplacements(a)[0].nom).toBeUndefined();
    expect(() => runs.renommerEtat(a, 5, "x")).toThrow(/vide/);
  });
  it("supprime sans effacer, puis restaure", () => {
    runs.supprimer("run-a");
    expect(runs.lister().length).toBe(1);
    runs.restaurer(runs.supprimees()[0].dossier);
    expect(runs.verifierEtat(runs.obtenir("run-a"), 1)).toBeTruthy();
  });
  it("montre les autres runs quand l'une d'elles est abîmée", () => {
    const abimee = path.join(base, "runs/run-abimee");
    fs.mkdirSync(abimee);
    fs.writeFileSync(path.join(abimee, "run.json"), "\0\0\0");
    expect(runs.lister().map((r: any) => r.id)).toEqual(expect.arrayContaining(["run-a", "run-b"]));
    expect(() => runs.obtenir("run-abimee")).toThrow(/illisible/);
    fs.rmSync(abimee, { recursive: true });
  });
  it("prend la sauvegarde la plus récente quand la ROM a été renommée", () => {
    const run = { id: "run-gba", jeu: "emeraude", titre: "BPE" };
    const saves = path.join(runs.dossierUser(run.id), "saves");
    expect(relance.fichierSauvegarde(run)).toBe(null);
    fs.mkdirSync(saves, { recursive: true });
    for (const [nom, date] of [
      ["ancienne.sav", 1000],
      ["jeu.sav", 2000],
    ] as const) {
      fs.writeFileSync(path.join(saves, nom), "");
      fs.utimesSync(path.join(saves, nom), date, date);
    }
    expect(relance.fichierSauvegarde(run)).toBe(path.join(saves, "jeu.sav"));
  });
  it("refuse un identifiant qui sort du dossier", () => expect(() => runs.dossier("../x")).toThrow());
});

describe("place sur le disque", () => {
  const poser = (id: string, champs: object) => {
    fs.mkdirSync(path.join(runs.dossierUser(id), "sdmc"), { recursive: true });
    fs.writeFileSync(path.join(runs.dossierUser(id), "sdmc", "main"), "partie");
    return runs.enregistrer({
      id,
      jeu: "usum-a",
      titre: "0004",
      options: { ironmon: "kaizo" },
      temps: 1000,
      nom: "Run 1",
      numero: 1,
      creee: 1,
      jouee: 1,
      ...champs,
    });
  };
  it("ne vide que les runs IronMon perdues ou abandonnées", () => {
    const liste = [
      poser("finie-1", { finie: true }),
      poser("abandon-1", { abandonnee: true, jouee: 10 }),
      poser("abandon-2", { abandonnee: true, jouee: 20 }),
      poser("en-cours", {}),
      poser("gardee", { finie: true, gardee: true }),
      poser("renommee", { finie: true, nom: "Pour ma vidéo" }),
      poser("nuzlocke", { finie: true, options: { ironmon: "non" } }),
      poser("normale", { finie: true, options: null }),
      poser("autre-jeu", { finie: true, jeu: "y" }),
    ];
    expect(runs.aAlleger("usum-a", liste).map((r: any) => r.id)).toEqual([
      "finie-1",
      "abandon-1",
      "abandon-2",
    ]);
  });
  it("garde les statistiques et le dossier commun des effets", () => {
    const run = poser("finie-2", { finie: true });
    const communs = path.join(base, "effets-communs");
    fs.mkdirSync(communs);
    fs.writeFileSync(path.join(communs, "effet"), "x");
    fs.symlinkSync(communs, path.join(runs.dossierUser(run.id), "shaders"), "junction");
    runs.alleger(run);
    expect(fs.existsSync(runs.dossierUser(run.id))).toBe(false);
    expect(fs.existsSync(path.join(communs, "effet"))).toBe(true);
    expect(runs.obtenir(run.id)).toMatchObject({ allegee: true, temps: 1000, finie: true });
    for (const r of runs.lister()) fs.rmSync(runs.dossier(r.id), { recursive: true, force: true });
  });
});

describe("ordre des jeux", () => {
  const { trier, ranger } = req("../electron/lib/ordre.cjs");
  const jeux = ["y", "rubis-omega", "ultra-soleil", "platine"].map((cle) => ({ cle }));
  const noms = (l: any[]) => l.map((x) => x.cle);
  const temps = [
    { jeu: "platine", temps: 10 },
    { jeu: "ultra-soleil", temps: 30 },
    { jeu: "platine", temps: 25 },
  ];
  it("met le plus joué en premier, toutes parties comprises", () => {
    expect(noms(trier(jeux, [], temps))).toEqual(["platine", "ultra-soleil", "y", "rubis-omega"]);
  });
  it("suit l'ordre du joueur, puis le temps de jeu pour les nouveaux jeux", () => {
    expect(noms(trier(jeux, ["rubis-omega", "y"], temps))).toEqual([
      "rubis-omega",
      "y",
      "platine",
      "ultra-soleil",
    ]);
  });
  it("range une console sans toucher aux autres", () => {
    expect(ranger(["platine", "noir", "y", "soleil"], ["soleil", "y"])).toEqual([
      "soleil",
      "y",
      "platine",
      "noir",
    ]);
  });
});
