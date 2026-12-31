import fs from "fs";
import os from "os";
import path from "path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const base = fs.mkdtempSync(path.join(os.tmpdir(), "cartouche-mods-"));
const TITRE = "000400000011C400";
const ecrire = (relatif: string, texte: string) => {
  const fichier = path.join(base, relatif);
  fs.mkdirSync(path.dirname(fichier), { recursive: true });
  fs.writeFileSync(fichier, texte);
};
let mods: any;

beforeAll(async () => {
  process.env.CARTOUCHE_DATA_DIR = path.join(base, "donnees");
  mods = (await import("../electron/lib/mods.cjs")).default;
});
afterAll(() => fs.rmSync(base, { recursive: true, force: true }));

const ajouter = (dossier: string, nom = "Essai") =>
  mods.ajouter({ cle: "rubis-omega", titre: TITRE, dossier: path.join(base, dossier), nom });

describe("mods 3DS", () => {
  it("trouve le mod du bon jeu, même rangé comme sur une console", () => {
    ecrire(`luma/luma/titles/${TITRE}/romfs/a/0/1/2`, "mod");
    ecrire(`luma/luma/titles/${TITRE}/code.ips`, "patch");
    ecrire("luma/luma/titles/000400000011C500/romfs/a/0/1/2", "autre");
    ajouter("luma");
    const partie = path.join(base, "partie");
    expect(mods.poser("rubis-omega", partie)).toEqual({ noms: ["Essai"], genes: [] });
    expect(fs.readFileSync(path.join(partie, "romfs/a/0/1/2"), "utf8")).toBe("mod");
    expect(fs.existsSync(path.join(partie, "exefs/code.ips"))).toBe(true);
  });

  it("refuse un dossier sans mod, ou le mod d'un autre jeu", () => {
    ecrire("rien/lisez-moi.txt", "");
    ecrire("autre/000400000011C500/romfs/a", "");
    expect(() => ajouter("rien")).toThrow("Aucun mod 3DS");
    expect(() => ajouter("autre")).toThrow("autre jeu");
    expect(mods.lister("rubis-omega")).toHaveLength(1);
  });

  it("laisse passer la randomisation d'abord", () => {
    ecrire("randomisee/code.bin", "hasard");
    ecrire("randomisee/romfs/a/0/1/2", "hasard");
    const partie = path.join(base, "randomisee");
    expect(mods.poser("rubis-omega", partie).genes).toEqual(["Essai"]);
    expect(fs.readFileSync(path.join(partie, "romfs/a/0/1/2"), "utf8")).toBe("hasard");
    expect(fs.existsSync(path.join(partie, "exefs"))).toBe(false);
  });

  it("ne pose pas un mod coupé", () => {
    const [{ id }] = mods.lister("rubis-omega");
    mods.activer("rubis-omega", id, false);
    expect(mods.poser("rubis-omega", path.join(base, "vide"))).toEqual({ noms: [], genes: [] });
    mods.supprimer("rubis-omega", id);
    expect(mods.lister("rubis-omega")).toEqual([]);
  });
});
