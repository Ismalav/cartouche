import { describe, expect, it } from "vitest";
import { parJeu } from "../src/banque/parJeu";
import type { Partie } from "../src/banque/modele";
import { req } from "./aide";

const runs = req("../electron/lib/runs.cjs");
const partie = (run: string, jeu: string) => ({ run, jeu }) as Partie;

describe("Banque : les parties d'un jeu ensemble", () => {
  it("garde l'ordre des jeux et des parties", () => {
    const rayons = parJeu([partie("a", "lune"), partie("b", "platine"), partie("c", "lune")]);
    expect(rayons.map(({ jeu, parties }) => [jeu, parties.map(({ run }) => run)])).toEqual([
      ["lune", ["a", "c"]],
      ["platine", ["b"]],
    ]);
  });
});

describe("Nom d'une partie", () => {
  it("enlève les espaces autour, coupe s'il est trop long, et accepte l'absence de nom", () => {
    expect(runs.nomPropre("  Run vidéo ")).toBe("Run vidéo");
    expect(runs.nomPropre("a".repeat(60))).toHaveLength(40);
    expect(runs.nomPropre(undefined)).toBe("");
  });
});
