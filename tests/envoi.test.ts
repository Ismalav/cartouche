import { expect, it } from "vitest";
import { refusDe } from "../src/banque/envoi";
import type { Partie, Pokemon } from "../src/banque/modele";

const HACK = "boundless-black-2";
const partie = (monde: string | null) => ({ run: "a", monde, generation: 5, refus: null }) as Partie;
const pokemon = (monde: string | null, dans: Pokemon["dans"] = null) =>
  ({ generation: 5, monde, dans }) as Pokemon;

it("ne mélange pas un hack et les jeux officiels", () => {
  expect(refusDe(partie(HACK), [pokemon(HACK)])).toBe(null);
  expect(refusDe(partie(null), [pokemon(null)])).toBe(null);
  expect(refusDe(partie(null), [pokemon(HACK)])).toMatch(/jeu modifié/);
  expect(refusDe(partie(HACK), [pokemon(null)])).toMatch(/jeu modifié/);
  // Une boîte mélangée part : seuls les autres restent.
  expect(refusDe(partie(HACK), [pokemon(null), pokemon(HACK)])).toBe(null);
  expect(refusDe(partie(HACK), [pokemon(HACK, { run: "a", jeu: HACK })])).toMatch(/déjà/);
});
