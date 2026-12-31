import { describe, expect, it } from "vitest";
import { changer, contraste, NEUTRE, NUANCES, palette, THEMES } from "../electron/lib/couleurs.cjs";

const THEMES_NOMS = ["nuit", "console", "pixel"] as const;

describe("couleurs du joueur", () => {
  it("garde le thème tel quel tant que rien n'est changé", () => {
    expect(palette("nuit", {})).toBeNull();
    const vertes = changer({}, "nuit", { accent: "#2fbf8f" });
    expect(vertes.nuit?.accent).toBe("#2fbf8f");
    expect(palette("pixel", vertes)).toBeNull();
    expect(changer(vertes, "nuit", THEMES.nuit)).toEqual({});
  });

  it("refuse une couleur ou une luminosité impossible", () => {
    const { nuit } = changer({}, "nuit", { accent: "rouge", fond: "#5b8cff", lumiere: 400 });
    expect(nuit).toEqual({ accent: THEMES.nuit.accent, fond: "#5b8cff", lumiere: 0 });
  });

  it("reste lisible avec tous les choix", () => {
    const couleurs = [...NUANCES, NEUTRE, "#000000", "#ffffff", "#0000ff", "#ffff00"];
    for (const theme of THEMES_NOMS)
      for (const accent of couleurs)
        for (const fond of couleurs)
          for (const lumiere of [0, 50, 100]) {
            const p = palette(theme, { [theme]: { accent, fond, lumiere } })!;
            const quoi = [theme, accent, fond, lumiere].join(" ");
            expect(contraste(p.texte, p.fond), quoi).toBeGreaterThan(6.5);
            expect(contraste(p.doux, p.fond), quoi).toBeGreaterThan(4.4);
            expect(contraste(p.accent, p.fond), quoi).toBeGreaterThan(3.1);
            expect(contraste(p.encre, p.accent), quoi).toBeGreaterThan(3.1);
          }
  });
});
