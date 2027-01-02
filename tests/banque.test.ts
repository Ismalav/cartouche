import { beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { base, req } from "./aide";

const banque = req("../electron/lib/banque.cjs");

const pokemon = (plus = {}) => ({
  octets: "AAAA",
  generation: 3,
  espece: 25,
  forme: 0,
  niveau: 12,
  experience: 1000,
  eclat: 5000,
  secondTalent: true,
  types: ["ELECTRIC"],
  talent: "Statik",
  numeroNature: 1, // Solo : attaque montée, défense baissée
  base: [35, 55, 30, 50, 40, 90],
  individuelles: [31, 31, 31, 31, 31, 31],
  effort: [0, 252, 0, 0, 0, 0],
  attaques: [{ id: 33, nom: "Charge", type: "NORMAL", pp: 35, ppMax: 56, plus: 3 }],
  ...plus,
});
const fiche = {
  especes: {
    25: { t: ["FIRE"], s: [100, 100, 100, 100, 100, 100], l: 0, k: [1, 2] },
    "25-1": { t: ["ICE"], s: [1, 1, 1, 1, 1, 1], l: 1, k: [3, 0] },
  },
  attaques: { 33: ["Charge", "Tackle", "WATER", "PHYSICAL", 40, 100, 10] },
};
const cadre = { famille: "e", talents: ["", "Un", "Deux", "Trois"] };

describe("Banque : ce que la run a changé", () => {
  it("laisse tel quel un Pokémon d'un jeu d'origine", () => {
    const vu = banque.decrire(pokemon(), banque.changements(pokemon(), null, null), cadre);
    expect(vu).toMatchObject({ types: ["ELECTRIC"], talent: "Statik", niveau: 12, shiny: false });
    expect(vu).not.toHaveProperty("octets");
  });
  it("reprend types, talent, attaques et niveau de la version randomisée", () => {
    const propre = banque.changements(pokemon(), fiche, { StandardizeEXPCurves: true });
    const vu = banque.decrire(pokemon(), propre, cadre);
    expect(vu).toMatchObject({ types: ["FIRE"], talent: "Deux", niveau: 10 });
    expect(vu.attaques[0]).toMatchObject({ type: "WATER", ppMax: 16 });
  });
  it("suit la forme, la courbe des légendaires et le premier talent s'il est seul", () => {
    const autre = pokemon({ forme: 1, experience: 1250 });
    expect(banque.changements(autre, fiche, { EvolutionsMod: "RANDOM" })).toMatchObject({
      types: ["ICE"],
      talent: 3,
      niveau: 10,
    });
  });
  it("garde le niveau d'un Pokémon envoyé, quelle que soit la courbe du jeu", () => {
    const points = (plus: object, options: object | null) =>
      banque.experienceDansLeJeu(pokemon(plus), fiche, options);
    const commune = { StandardizeEXPCurves: true };
    expect(points({}, null)).toBe(null);
    expect(points({ niveau: 10 }, commune)).toBe(1000);
    expect(points({ niveau: 12 }, commune)).toBe(12 ** 3);
    expect(points({ niveau: 12, forme: 1 }, commune)).toBe((5 * 12 ** 3) / 4);
  });
  it("suit la courbe qu'un hack a donnée à une espèce", () => {
    const hack = { ...fiche, especes: { ...fiche.especes, 25: { ...fiche.especes[25], c: 4 } } };
    expect(banque.changements(pokemon({ experience: 800 }), hack, null).niveau).toBe(10);
    expect(banque.experienceDansLeJeu(pokemon({ experience: 1000, niveau: 10 }), hack, null)).toBe(1000);
    expect(banque.experienceDansLeJeu(pokemon({ experience: 8000, niveau: 10 }), hack, null)).toBe(800);
  });
  it("calcule les statistiques comme le jeu", () => {
    const vu = banque.decrire(
      pokemon({
        niveau: 5,
        numeroNature: 0,
        base: [56, 43, 71, 74, 55, 21],
        individuelles: [7, 23, 8, 26, 19, 19],
        effort: [0, 0, 0, 0, 0, 0],
      }),
      null,
      cadre,
    );
    // Relevé dans une vraie sauvegarde d'Ultra-Soleil.
    expect(vu.stats).toEqual([20, 10, 12, 13, 11, 8]);
    const nature = banque.decrire(pokemon({ niveau: 100 }), null, cadre).stats;
    expect(nature.slice(1, 3)).toEqual([Math.floor(209 * 1.1), Math.floor(96 * 0.9)]);
  });
  it("suit le taux de shiny choisi", () => {
    const rare = pokemon({ eclat: 100 });
    expect(banque.decrire(rare, null, cadre).shiny).toBe(false);
    expect(banque.decrire(rare, null, { ...cadre, chromatiques: 512 }).shiny).toBe(true);
  });
});

describe("Banque : les boîtes", () => {
  const range = (octets: string) => ({ octets, generation: 3 });
  const octets = (boite: number) => banque.boites()[boite].places.map((p: any) => p?.octets ?? null);
  beforeEach(() => fs.rmSync(path.join(base, "banque.json"), { force: true }));

  it("range aux premières places libres, sans doublon", () => {
    expect(banque.ranger([range("a"), range("b")])).toBe(2);
    expect(banque.ranger([range("b"), range("c")])).toBe(1);
    expect(octets(0).slice(0, 4)).toEqual(["a", "b", "c", null]);
  });
  it("garde toujours une boîte vide à la fin", () => {
    expect(banque.boites().length).toBe(1);
    banque.ranger(Array.from({ length: 31 }, (_, i) => range(`p${i}`)));
    expect(banque.boites().length).toBe(3);
    expect(octets(1)[0]).toBe("p30");
    banque.relacher({ boite: 1, place: 0 });
    expect(banque.boites().length).toBe(2);
  });
  it("déplace, échange et relâche", () => {
    banque.ranger([range("a"), range("b")]);
    banque.deplacer({ boite: 0, place: 0 }, { boite: 1, place: 5 });
    expect([octets(0)[0], octets(1)[5]]).toEqual([null, "a"]);
    banque.deplacer({ boite: 0, place: 1 }, { boite: 1, place: 5 });
    expect([octets(0)[1], octets(1)[5]]).toEqual(["a", "b"]);
    banque.relacher({ boite: 1, place: 5 });
    expect(octets(1)[5]).toBe(null);
    expect(() => banque.deplacer({ boite: 0, place: 0 }, { boite: 9, place: 0 })).toThrow(/place/);
    expect(() => banque.relacher({ boite: 0, place: 30 })).toThrow(/place/);
  });
  it("renomme une boîte", () => {
    banque.nommer(0, "  Favoris ");
    expect(banque.boites()[0].nom).toBe("Favoris");
  });
  it("change le décor d'une boîte, ou de toutes et des suivantes", () => {
    banque.ranger(Array.from({ length: 31 }, (_, i) => range(`p${i}`)));
    const fonds = () => banque.boites().map((boite: { fond?: string }) => boite.fond);
    banque.decorer(1, "platine/17");
    expect(fonds()).toEqual([undefined, "platine/17", undefined]);
    banque.decorer(null, "dessin/3");
    banque.ranger(Array.from({ length: 30 }, (_, i) => range(`q${i}`)));
    expect(fonds()).toEqual(["dessin/3", "dessin/3", "dessin/3", "dessin/3"]);
    expect(() => banque.decorer(9, "dessin/3")).toThrow(/décor/);
    expect(() => banque.decorer(0, "../secret/1")).toThrow(/décor/);
  });
});
