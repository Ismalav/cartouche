import { expect, test, vi } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { versSdl } = require("../electron/lib/touches-sdl.cjs");
const fulldex = require("../electron/lib/fulldex.cjs");
const fulldexGba = require("../electron/lib/fulldex-gba.cjs");
const { processus } = require("../electron/lib/plateforme/index.cjs");
const memoire = require("../electron/lib/memoire-ds.cjs");
const surWindows = test.runIf(process.platform === "win32");

surWindows("les touches de Windows deviennent celles de SDL", () => {
  const fleches = [0x25, 0x26, 0x27, 0x28].map(versSdl);
  expect(fleches).toEqual([80, 82, 79, 81]);
  expect(versSdl(0x0d)).toBe(40);
  expect(versSdl(0x7c)).toBe(104);
});

test("seuls les jeux qu'il sait élargir lui sont confiés", () => {
  expect(["CPUF", "IREF", "IPKF", "APAF"].every(fulldex.connait)).toBe(true);
  expect(["ADAF", "IMWE", "BPEF"].some(fulldex.connait)).toBe(false);
});

const MO = 0x100000;

test.each([
  ["4 Mo", 4 * MO],
  ["8 Mo, comme Noir 2 dans FullDex", 8 * MO],
])("la mémoire de la console est trouvée : %s", (_nom, taille) => {
  const ram = Buffer.alloc(16 * MO);
  ram.write("IREF", taille - 0x200 + 0x0c, "latin1");
  ram.writeUInt32LE(1234, 0x1000);
  vi.spyOn(processus, "ouvrir").mockReturnValue(1);
  vi.spyOn(processus, "zones").mockReturnValue([{ base: 0, taille: ram.length }]);
  vi.spyOn(processus, "lire").mockImplementation((...args: unknown[]) => {
    const [, adresse, nombre] = args as [unknown, number, number];
    return ram.subarray(adresse, adresse + nombre);
  });
  const lecteur = memoire.ouvrir(1, "IREF");
  expect(lecteur.lire(0x02001000, 4).readUInt32LE(0)).toBe(1234);
  vi.restoreAllMocks();
});

test("les jeux GBA qui ont une version large", () => {
  expect(["BPEF", "BPRF", "BPGE", "AXVJ", "AXPD"].every(fulldexGba.connait)).toBe(true);
  expect(["BPRJ", "BPGJ", "IREF"].some(fulldexGba.connait)).toBe(false);
});

test("la console cachée qui enregistre la musique n'est pas prise pour celle du joueur", () => {
  const taille = 0x48000;
  const memoires = new Map([
    [1, Buffer.alloc(taille)],
    [2, Buffer.alloc(taille)],
  ]);
  vi.spyOn(processus, "ouvrir").mockReturnValue(1);
  vi.spyOn(processus, "zones").mockReturnValue([1, 2].map((base) => ({ base, taille })));
  vi.spyOn(processus, "lire").mockImplementation((...args: unknown[]) => {
    const [, adresse, nombre] = args as [unknown, number, number];
    const base = adresse >= 2 && nombre === taille ? 2 : Math.min(adresse, 1);
    return Buffer.from(memoires.get(base)!.subarray(0, nombre));
  });
  const lecteur = new fulldexGba.Lecteur(1);
  lecteur.observer();
  expect(lecteur.base).toBeNull();
  // La cachée ne change que sa petite mémoire, celle du son.
  memoires.get(1)!.writeUInt32LE(9, 0x40010);
  memoires.get(2)!.writeUInt32LE(9, 0x100);
  lecteur.observer();
  expect(lecteur.base).toBe(2);
  vi.restoreAllMocks();
});

surWindows("rien n'est ajouté au jeu sans que le joueur le demande", () => {
  const sans = fulldex.reglages({ touches: undefined });
  expect(sans.exp_all).toBe(0);
  expect(fulldex.reglages({ touches: undefined, multiExp: true }).exp_all).toBe(1);
});
