import { createRequire } from "node:module";
import { expect, it } from "vitest";
const req = createRequire(import.meta.url);
const { BOSS, FINALES } = req("../electron/lib/boss.cjs");
const { traduire, pourJeu, DEFAUTS } = req("../electron/lib/options.cjs");
const { replacer, somme } = req("../electron/lib/pokedex-gba.cjs");
const rom = req("../electron/lib/rom.cjs");
const { creer } = req("../electron/lib/memoire-gba.cjs");

it("traite Emerald Legacy comme un hack d'Émeraude", () => {
  expect(rom.famille("emerald-legacy")).toBe("el");
  expect(rom.estHack("emerald-legacy")).toBe(true);
  expect(rom.aSaSauvegarde("emerald-legacy")).toBe(false);
  expect(rom.estDeplacee("emerald-legacy")).toBe(true);
  expect(rom.estDeplacee("emeraude")).toBe(false);
  // Marc à l'arène 8, Pierre Rochard à la Ligue.
  expect(BOSS.el.at(-2).qui.at(-1)).toBe(FINALES.el[0][0]);
  const ids = pourJeu("el").flatMap((c: any) => c.options.map((o: any) => o.id));
  expect(ids).toContain("MoveTutorMovesMod");
  expect(ids).not.toContain("NATIONAL_DEX_AT_START");
  const { fvx } = traduire({ ...DEFAUTS, ironmon: "kaizo" }, "el");
  expect(fvx.filter((x: string) => x.startsWith("Update"))).toEqual([]);
});

/** Une sauvegarde de deux fois 14 blocs, dans le désordre comme le jeu les écrit. */
function sauvegarde() {
  const octets = Buffer.alloc(0x20000, 0x11);
  for (let i = 0; i < 28; i++) octets.writeUInt16LE((i + 3) % 14, i * 0x1000 + 0xff4);
  return octets;
}
const debutDe = (octets: Buffer, moitie: number, numero: number) =>
  Array.from({ length: 14 }, (_, i) => (moitie * 14 + i) * 0x1000).find(
    (p) => octets.readUInt16LE(p + 0xff4) === numero,
  )!;

it("remet le Pokédex de Legacy à sa place, et rend les Baies", () => {
  const avant = sauvegarde();
  const apres = Buffer.from(avant);
  const [zero, un, quatre, boite] = [0, 1, 4, 5].map((n) => debutDe(avant, 1, n));
  // Ce que fait l'outil de la banque : le Pokédex, ses deux copies à l'ancienne place, et la boîte.
  for (const place of [zero + 0x5c, un + 0x988, quatre + 0x3b24 - 3 * 0xf80]) apres[place] = 0x55;
  apres[boite + 8] = 0x77;
  const fini = replacer(avant, apres);
  expect(fini[un + 0x988]).toBe(0x11);
  expect(fini[un + 0xaf0]).toBe(0x55);
  expect(fini[quatre + 0x3b24 - 3 * 0xf80]).toBe(0x11);
  expect(fini[quatre + 0x3b34 - 3 * 0xf80]).toBe(0x55);
  expect(fini[boite + 8]).toBe(0x77);
  for (const p of [un, quatre])
    expect(fini.readUInt16LE(p + 0xff6)).toBe(somme(fini.subarray(p, p + 0x1000)));
  // L'autre moitié, plus ancienne, reste telle quelle.
  expect(fini.subarray(0, 14 * 0x1000).equals(avant.subarray(0, 14 * 0x1000))).toBe(true);
});

it("lit le sac agrandi et les badges déplacés", async () => {
  const grande = Buffer.alloc(0x40000);
  const petite = Buffer.alloc(0x8000);
  const [deux, un] = [0x4000, 0x4000 + 0xfc0];
  petite.writeUInt32LE(0x02000000 + un, 0x5f6c);
  petite.writeUInt32LE(0x02000000 + deux, 0x5f70);
  grande.writeUInt16LE(0x1234, deux + 0xac);
  const poser = (place: number, objet: number, nombre: number) => {
    grande.writeUInt16LE(objet, un + place);
    grande.writeUInt16LE(nombre ^ 0x1234, un + place + 2);
  };
  poser(0x560 + 4 * 119, 13, 7);
  poser(0x8f8, 139, 9);
  grande[un + 0x14f0] = 0x80;
  grande[un + 0x14f1] = 1;
  const jeu = creer("el", "BPEE", async (a: number, n: number) =>
    a >= 0x03000000
      ? petite.subarray(a - 0x03000000, a - 0x03000000 + n)
      : grande.subarray(a - 0x02000000, a - 0x02000000 + n),
  );
  expect(await jeu.sac()).toEqual([
    { id: 13, n: 7 },
    { id: 139, n: 9 },
  ]);
  expect((await jeu.badges()).filter(Boolean).length).toBe(2);
});
