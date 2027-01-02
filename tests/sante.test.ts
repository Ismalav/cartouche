import { expect, it } from "vitest";
import { req } from "./aide";

const sante = req("../electron/lib/sante.cjs");
const image = (fpsJeu: number, fpsSysteme = 60) => ({ fpsJeu, fpsSysteme });

it("repère un jeu figé après 30 s, une seule fois, puis sa reprise", () => {
  const s = sante.nouvelle();
  expect(sante.suivre(s, image(30), 1_000_000)).toBe("releve");
  expect(sante.suivre(s, image(0), 1_001_000)).toBe(null);
  expect(sante.suivre(s, image(0), 1_030_000)).toBe(null);
  expect(sante.suivre(s, image(0), 1_031_000)).toBe("fige");
  expect(sante.suivre(s, image(0), 1_032_000)).toBe(null);
  expect(s.fige).toBe(true);
  expect(sante.suivre(s, image(30), 1_033_000)).toBe("repart");
  expect(s.fige).toBe(false);
});

it("ne prend pas un chargement ni une pause pour un jeu figé", () => {
  const s = sante.nouvelle();
  sante.suivre(s, image(0), 1_000_000);
  sante.suivre(s, image(30), 1_020_000);
  expect(sante.suivre(s, image(0), 1_040_000)).toBe(null);
  sante.suivre(s, image(0, 0), 1_060_000);
  expect(sante.suivre(s, image(0), 1_080_000)).toBe(null);
  expect(sante.suivre(s, { marche: true }, 1_200_000)).toBe(null);
});
