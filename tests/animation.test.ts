import { describe, expect, it } from "vitest";
import { lireBloc } from "../src/modele3d/bloc";
import { req } from "./aide";

const { courbe, valeurA } = req("../electron/lib/modele/courbe.cjs");
const { IMAGES } = req("../electron/lib/modele/pose.cjs");
const { vivant } = req("../electron/lib/modele/vivant.cjs");

const lire = (valeurs: number[]) => (i: number) => valeurs[i];

describe("animation d'un modèle", () => {
  it("passe par chaque image clé", () => {
    const piste = courbe([0, 10, 30], lire([1, 5, 1]), lire([0, 0.2, 0]));
    expect([0, 10, 30].map((image) => valeurA(piste, image))).toEqual([1, 5, 1]);
    expect(valeurA(piste, 99)).toBe(1);
  });

  it("suit une droite quand les pentes sont celles de la droite", () => {
    const droite = courbe([0, 10], lire([0, 20]), lire([2, 2]));
    expect(valeurA(droite, 3)).toBeCloseTo(6);
    expect(valeurA(courbe([0, 10], lire([0, 20])), 3)).toBeCloseTo(6);
  });

  it("laisse les valeurs fixes telles quelles", () => {
    expect(valeurA(0.5, 12)).toBe(0.5);
    expect(valeurA(undefined, 12)).toBeUndefined();
  });

  it("range un modèle que la page relit", () => {
    const quatre = new Float32Array([0, 0, 0, 1, 1, 0, 0, 1, 0, 1, 0, 1]);
    const sommets = { nb: 3, pos: quatre, norm: quatre, coul: quatre, uv: [quatre, quatre, quatre] };
    const os = { nom: "Tronc", parent: -1, s: [1, 1, 1], r: [0, 0, 0], t: [0, 0, 0] };
    const mat = { tex: [{ nom: "peau.tga" }] };
    const bloc = vivant({
      lu: {
        os: [os],
        parties: [
          { nom: "corps", mat, rang: 0, prio: 0, sommets, subs: [{ os: [], mode: 0, idx: [0, 1, 2] }] },
        ],
      },
      pose: { [IMAGES]: 20, Tronc: { t: [courbe([0, 20], lire([0, 10]))] } },
      gestes: { cri: [{ [IMAGES]: 1 }, { [IMAGES]: 3, Tronc: { t: [7] } }] },
      textures: { peau: () => ({ l: 1, h: 1, px: Buffer.from([1, 2, 3, 255]) }) },
    });
    const lu = lireBloc(new Uint8Array(bloc).buffer);
    expect([lu.suites, lu.nombreOs, lu.monde]).toEqual([
      { attente: { debut: 0, nombre: 20 }, cri: { debut: 20, nombre: 4 } },
      1,
      null,
    ]);
    expect(lu.peau[10 * 12 + 9]).toBeCloseTo(5);
    expect(lu.peau[22 * 12 + 9]).toBeCloseTo(7);
    expect([...lu.parties[0].subs[0].tri]).toEqual([0, 1, 2]);
    expect([...lu.parties[0].poids.slice(0, 4)]).toEqual([1, 0, 0, 0]);
    expect([...lu.textures["peau.tga"].px]).toEqual([1, 2, 3, 255]);
  });
});
