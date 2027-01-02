import { describe, expect, it } from "vitest";
import { req } from "./aide";

const { creer } = req("../electron/lib/memoire-gb.cjs");
const { effetDeKanto } = req("../electron/lib/suivi.cjs");
const { consoleDe } = req("../electron/lib/familles.cjs");
const { placer } = req("../electron/lib/plan.cjs");
const catalogue = req("../electron/lib/catalogue.cjs");
const { traduire } = req("../electron/lib/options.cjs");

const hexa = (texte: string) => Buffer.from(texte.replace(/\s/g, ""), "hex");

/** Relevé dans Rouge en français, face au Carapuce du rival. */
const ROUGE: [number, string][] = [
  [0xd168, "01b0ff0000000000"],
  [0xd170, "b0001400001414 2d0a2d0000b62c0000870000000000000000000077f4232800000500140 00a000a000d000a"],
  [0xd05c, "02"],
  [0xd019, "b00011000014142d0a2d000077f405001400 0a000a000d000a21280000"],
  [0xcfea, "b1000e000015152d2127000098880500 14000a000c000a000a231e0000"],
  [0xd8a1, "01b1ff0000000000"],
  [0xd8a9, "b100140000151 52d2127 0000b62c00008700000000000000000000 9888231e0000050014000a000c000a000a"],
  [0xcd1a, "0707070707070707"],
  [0xcd2e, "0607070707070707"],
  [0xccf2, "21"],
  [0xd322, "0114 03ff"],
  [0xd35b, "01"],
  [0xd363, "28"],
];

const lecteurDe = (famille: string, morceaux: [number, string][]) => {
  const memoire = Buffer.alloc(0x10000);
  for (const [place, texte] of morceaux) hexa(texte).copy(memoire, place);
  return creer(famille, "", async (place: number, taille: number) =>
    Buffer.from(memoire.subarray(place, place + taille)),
  );
};

const interne = Array(256).fill(0);
interne[0xb0] = 4;
interne[0xb1] = 7;
const attaque = (pp: number) => ["", "", "NORMAL", "PHYSICAL", 40, 100, pp];
const DONNEES = {
  internes: interne,
  especes: {},
  attaques: { 10: attaque(35), 45: attaque(40), 33: attaque(35), 39: attaque(30) },
};

describe("Game Boy", () => {
  it("sépare la Game Boy Color de la Game Boy", () => {
    expect(["rb", "j", "oa", "c"].map(consoleDe)).toEqual(["gb", "gb", "gbc", "gbc"]);
    const { jeu } = placer(1920, 1080, { console: "gbc", fiche: true });
    expect(jeu.l / jeu.h).toBeCloseTo(160 / 144, 2);
  });

  it("trouve l'équipe malgré le décalage de la version française", async () => {
    const [moi] = await lecteurDe("rb", ROUGE).equipe(DONNEES);
    expect(moi).toMatchObject({ espece: 4, niveau: 5, pv: 20, oeuf: false });
    expect(moi.stats).toEqual([20, 10, 10, 10, 10, 13]);
    expect(moi.attaques.map((a: any) => a.id)).toEqual([10, 45]);
  });

  it("lit le combat, le sac, les badges et le lieu", async () => {
    const lecteur = lecteurDe("rb", ROUGE);
    const equipe = await lecteur.equipe(DONNEES);
    const { moi, eux } = await lecteur.combat(equipe, DONNEES);
    expect(moi[moi.actif]).toMatchObject({ espece: 4, pv: 17, pvMax: 20 });
    expect(eux[eux.actif]).toMatchObject({ espece: 7, pv: 14 });
    expect(eux[eux.actif].boosts[0]).toBe(-1);
    // L'adversaire ne dépense pas ses PP : l'attaque vue est marquée à part.
    expect(eux[eux.actif].attaques.map((a: any) => a.pp < a.ppMax)).toEqual([true, false]);
    expect(await lecteur.sac()).toEqual([{ id: 20, n: 3 }]);
    expect((await lecteur.badges()).slice(0, 2)).toEqual([true, false]);
    expect(await lecteur.lieu()).toBe(0x28);
    expect(await lecteur.sauvage()).toBe(false);
  });

  it("ne rend rien tant qu'aucune partie n'est chargée", async () => {
    expect(await lecteurDe("rb", []).equipe(DONNEES)).toEqual([]);
    expect(await lecteurDe("oa", []).equipe(DONNEES)).toEqual([]);
  });

  it("garde les types de la première génération", () => {
    expect(effetDeKanto("GHOST", ["PSYCHIC"])).toBe(0);
    expect(effetDeKanto("BUG", ["POISON"])).toBe(2);
    expect(effetDeKanto("ICE", ["FIRE"])).toBe(1);
    expect(effetDeKanto("WATER", ["FIRE", "ROCK"])).toBe(4);
  });

  it("ne propose que ce que ces jeux savent faire", () => {
    const options = (famille: string) =>
      catalogue.pourJeu(famille).flatMap((c: any) => c.options.map((o: any) => o.id));
    for (const famille of ["rb", "j", "oa", "c"]) {
      expect(options(famille)).not.toContain("AbilitiesMod");
      expect(options(famille)).not.toContain("ironmon");
      expect(catalogue.reglesIronmon(famille)).toEqual([]);
    }
    expect(options("oa")).toContain("RandomizeHeldItemsForBossTrainerPokemon");
    expect(options("rb")).not.toContain("RandomizeHeldItemsForBossTrainerPokemon");
    expect(options("j")).not.toContain("Starter3");
    const { fvx } = traduire(catalogue.PREREGLAGES.chaos, "rb");
    expect(fvx.some((reglage: string) => reglage.startsWith("AbilitiesMod"))).toBe(false);
  });

  it("n'impose pas IronMon à un jeu qui n'en a pas", () => {
    expect(catalogue.sansAbsentes({ ironmon: "kaizo" }, "rb").ironmon).toBe("non");
    expect(catalogue.sansAbsentes({ ironmon: "kaizo" }, "e").ironmon).toBe("kaizo");
  });
});
