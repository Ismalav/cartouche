import { describe, expect, it } from "vitest";
import { req } from "./aide";

describe("macOS", () => {
  const { traduire, depuisQt, drapeaux } = req("../electron/lib/mac/touches.cjs");
  const { placer } = req("../electron/lib/plan.cjs");
  it("traduit les touches de fonction, sans dépasser F20", () => {
    expect(traduire(0x73)).toMatchObject({ code: 0x76, maj: false });
    expect(traduire(0x83)).toMatchObject({ code: 0x5a, maj: false });
    expect(traduire(0x87)).toMatchObject({ code: 0x5a, maj: true });
    expect(drapeaux(traduire(0x84))).toBe(0x820000);
    expect(traduire(0x20)).toBe(null);
  });
  it("suit la disposition du clavier, même pour la touche 0", () => {
    const qwerty = new Map([["a".charCodeAt(0), 0]]);
    const azerty = new Map([["a".charCodeAt(0), 12]]);
    expect(traduire(depuisQt(65, qwerty)).code).toBe(0);
    expect(traduire(depuisQt(65, azerty)).code).toBe(12);
    expect(depuisQt(65, qwerty)).toBeTruthy();
    expect(depuisQt(66, qwerty)).toBe(null);
    expect(traduire(depuisQt(16777235, qwerty)).code).toBe(0x7e);
  });
  it("garde la fiche hors de la fenêtre du jeu 3DS", () => {
    const choix = { console: "3ds", disposition: "large", fiche: true };
    const { jeu, fiche, trou } = placer(1440, 900, { ...choix, trou: false });
    expect(trou).toBeFalsy();
    expect(jeu.x + jeu.l).toBeLessThanOrEqual(fiche.x);
    expect(placer(1440, 900, choix).trou).toBe(true);
  });
});
