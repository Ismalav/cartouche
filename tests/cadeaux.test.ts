import { expect, it } from "vitest";
import { req } from "./aide";

const cadeaux = req("../electron/lib/cadeaux.cjs");
const colis = req("../electron/lib/colis.cjs");
const LISTE = req("../electron/lib/cadeaux.json");

const accessibles = (suivis: object, derniereLue: string | undefined, actuelle: string) =>
  cadeaux
    .accessibles(suivis, derniereLue, actuelle)
    .map(({ version, pris }: { version: string; pris: boolean }) => [version, pris]);

it("offre le cadeau de la mise à jour, une seule fois", () => {
  expect(accessibles({}, "1.15.0", "1.15.0")).toEqual([]);
  expect(accessibles({}, "1.15.0", "1.16.0")).toEqual([["1.16.0", false]]);
  expect(accessibles({ "1.16.0": "pris" }, "1.16.0", "1.16.0")).toEqual([["1.16.0", true]]);
});

it("garde un cadeau laissé ou une version sautée", () => {
  expect(accessibles({ "1.16.0": "laisse" }, "1.16.0", "1.17.0")).toContainEqual(["1.16.0", false]);
  expect(accessibles({}, "1.14.0", "1.17.0")).toContainEqual(["1.16.0", false]);
});

it("ne donne que le dernier cadeau à un nouveau joueur", () => {
  const derniers = LISTE.filter(({ version }: { version: string }) => version === LISTE[0].version);
  expect(accessibles({}, undefined, "99.0.0")).toEqual(derniers.map(() => [LISTE[0].version, false]));
});

it("laisse prendre un à un les cadeaux d'une même version", () => {
  const cles = cadeaux.accessibles({}, "1.17.0", "1.18.0").map(({ cle }: { cle: string }) => cle);
  expect(new Set(cles).size).toBe(3);
  const restants = cadeaux.accessibles({ [cles[1]]: "pris" }, "1.17.0", "1.18.0");
  expect(restants.map(({ pris }: { pris: boolean }) => pris)).toEqual([false, true, false]);
});

it("n'offre que des Pokémon bien formés, racontés dans les deux langues", () => {
  for (const { generation, octets, histoire } of LISTE)
    for (const langue of ["fr", "en"]) {
      expect(histoire[langue]).toBeTruthy();
      expect(() => colis.deballer({ octets: octets[langue], generation })).not.toThrow();
    }
});

it("reconnaît un cadeau, mais pas un sosie capturé", () => {
  const gba = LISTE.find(({ generation }: { generation: number }) => generation === 3);
  const octets = Buffer.from(gba.octets.en, "base64");
  const lu = (generation: number, contenu: Buffer) =>
    cadeaux.reconnaitre({ octets: contenu.toString("base64"), generation })?.version;
  expect(lu(3, octets)).toBe(gba.version);
  const plusTard = Buffer.alloc(136);
  octets.copy(plusTard, 0, 0, 4);
  octets.copy(plusTard, 12, 4, 8);
  expect(lu(4, plusTard)).toBe(gba.version);
  const sosie = Buffer.from(octets);
  sosie[0] ^= 1;
  expect(lu(3, sosie)).toBe(undefined);
});
