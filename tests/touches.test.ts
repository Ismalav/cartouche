import { describe, expect, it } from "vitest";
import { req } from "./aide";

const qt = req("../electron/lib/qtconfig.cjs");

describe("Touches", () => {
  const t = req("../electron/lib/touches.cjs");
  const dit = (mode: string, choix: any, k: string) =>
    qt.commandes(mode, choix).find((x: string[]) => x[1] === `profiles\\1\\${k}`)[2];
  it("part des bonnes touches", () => {
    expect(dit("clavier", undefined, "button_a")).toBe('"code:68,engine:keyboard"');
    expect(dit("manette", undefined, "button_l")).toContain("button:9,");
  });
  it("échange au lieu de laisser une action sans touche", () => {
    const c = t.changer(t.DEPART.clavier, "button_a", 83);
    expect([c.button_a, c.button_b]).toEqual([83, 68]);
  });
  it("lit une manette Xbox comme le navigateur", () => {
    const b = Buffer.alloc(16);
    b.writeUInt16LE(0x2000 | 0x0001, 4);
    b[7] = 200;
    b.writeInt16LE(32767, 8);
    b.writeInt16LE(-32768, 10);
    const m = req("../electron/lib/plateforme/windows/manette.cjs").traduire(b);
    expect(m.boutons.flatMap((x: boolean, i: number) => (x ? [i] : []))).toEqual([1, 7, 12]);
    expect(m.axes.slice(0, 2)).toEqual([1, 1]);
  });
  it("transmet la manette à une 3DS lancée au clavier", () => {
    const b = Array(16).fill(false);
    const tenues = (axes: number[], c = t.DEPART) => {
      const m = t.masque3ds(b, axes, c);
      return t.TOUTES_3DS.filter((_: string, i: number) => (m >> i) & 1);
    };
    expect(tenues([0, 0, 0, 0])).toEqual([]);
    b[1] = b[12] = true;
    expect(tenues([0.9, 0, 0, -0.9])).toEqual(["pad_droite", "button_a", "button_up", "c_haut"]);
    const croix = t.deplacerAvec(t.DEPART, "croix");
    expect(tenues([0, 0.9, 0, 0], croix)).toEqual(["pad_haut", "button_a", "button_down"]);
  });
  it("marche doucement quand le stick est à peine penché", () => {
    const b = Array(16).fill(false);
    const tenues = (axes: number[]) => {
      const m = t.masque3ds(b, axes, t.DEPART);
      return t.TOUTES_3DS.filter((_: string, i: number) => (m >> i) & 1);
    };
    expect(tenues([0.45, 0, 0, 0])).toEqual(["pad_droite", "pad_lent"]);
    expect(tenues([0.7, -0.7, 0, 0])).toEqual(["pad_haut", "pad_droite"]);
    expect(tenues([0.2, 0, 0, 0])).toEqual([]);
  });
  it("fait marcher avec la croix", () => {
    const c = t.deplacerAvec(t.DEPART, "croix");
    expect(dit("manette", c, "circle_pad")).toContain("up:api$0controller$1button$011");
    expect(dit("manette", c, "button_up")).toContain("axis:1,direction:-,threshold:-0.5");
  });
  it("lit les touches d'un clavier français", () => {
    const k = (key: string, code = "") => t.codeClavier({ key, code });
    expect([
      k("é"),
      k("&"),
      k("z"),
      k("Enter", "NumpadEnter"),
      k("F5"),
      k("Dead"),
      k("Tab"),
      k("Escape"),
    ]).toEqual([0xc9, 38, 90, 16777221, null, null, null, null]);
  });
  it("ignore des touches illisibles ou en double", () => {
    expect(t.completer({ clavier: { button_a: 83 }, manette: 3, deplacer: "x" })).toEqual(t.DEPART);
  });
});

describe("manettes", () => {
  it("reconnaît la marque et ses boutons", () => {
    const { marqueManette, nomManette, boutonsMenu } = req("../electron/lib/touches.cjs");
    expect(marqueManette("Xbox 360 Controller (XInput STANDARD GAMEPAD)")).toBe("xbox");
    expect(marqueManette("DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)")).toBe(
      "playstation",
    );
    expect(marqueManette("Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)")).toBe("nintendo");
    expect(nomManette(boutonsMenu("nintendo").valider, "nintendo")).toBe("A");
    expect(nomManette(boutonsMenu("xbox").valider, "xbox")).toBe("A");
    expect(nomManette(boutonsMenu("playstation").valider, "playstation")).toBe("×");
  });
});

describe.skipIf(process.platform !== "win32")("Manettes lues par SDL", () => {
  const koffi = req("koffi");
  const lecteur = req("../electron/lib/plateforme/windows/sdl.cjs");
  const TAILLE = 136;
  /** Une manette fabriquée par SDL lui-même, avec l'identité d'un vrai modèle. */
  const brancher = (dll: any, fabricant: number, modele: number) => {
    const fiche = Buffer.alloc(TAILLE);
    fiche.writeUInt32LE(TAILLE, 0);
    fiche.writeUInt16LE(1, 4);
    [fabricant, modele, 6, 15].forEach((valeur, i) => fiche.writeUInt16LE(valeur, 8 + i * 2));
    return dll.func("uint32_t SDL_AttachVirtualJoystick(const uint8_t* fiche)")(fiche);
  };
  it("rend la même disposition pour PlayStation et Nintendo", () => {
    const sdl = lecteur.ouvrir();
    const dll = koffi.load("electron/SDL3.dll");
    const ouvrir = dll.func("void* SDL_OpenJoystick(uint32_t id)");
    const presser = dll.func("bool SDL_SetJoystickVirtualButton(void* m, int bouton, bool bas)");
    const pencher = dll.func("bool SDL_SetJoystickVirtualAxis(void* m, int axe, int16_t valeur)");
    const { marqueManette } = req("../electron/lib/touches.cjs");
    for (const [fabricant, modele, marque] of [
      [0x054c, 0x0ce6, "playstation"],
      [0x057e, 0x2009, "nintendo"],
    ] as const) {
      const id = brancher(dll, fabricant, modele);
      expect(id).toBeGreaterThan(0);
      const brute = ouvrir(id);
      const manette = sdl.ouvrir(id);
      expect(lecteur.estXbox(sdl, id)).toBe(false);
      expect(marqueManette(lecteur.nommer(sdl, id))).toBe(marque);
      for (const [bouton, attendu] of [
        [0, 0],
        [1, 1],
        [4, 8],
        [9, 4],
        [14, 15],
      ]) {
        presser(brute, bouton, true);
        sdl.actualiser();
        const { boutons } = lecteur.traduire(sdl, manette);
        expect(boutons.flatMap((bas: boolean, i: number) => (bas ? [i] : []))).toEqual([attendu]);
        presser(brute, bouton, false);
      }
      pencher(brute, 1, -32768);
      pencher(brute, 5, 32767);
      sdl.actualiser();
      const lue = lecteur.traduire(sdl, manette);
      expect(lue.axes[1]).toBe(-1);
      expect(lue.boutons[7]).toBe(true);
    }
  });
});

describe("Raccourcis en jeu", () => {
  const r = req("../electron/lib/combinaisons.cjs");
  const jeu = req("../electron/lib/touches.cjs").DEPART.clavier;
  const appui = (key: string, x = {}) =>
    r.lireAppui({ key, ctrlKey: false, shiftKey: false, altKey: false, metaKey: false, ...x });
  it("part de touches toutes différentes", () => expect(r.completer(undefined, jeu)).toEqual(r.DEPART));
  it("lit un appui", () => {
    expect(appui("F6")).toBe("F6");
    expect(appui("v")).toBe("V");
    expect(appui("V", { shiftKey: true, ctrlKey: true })).toBe("Ctrl+Shift+V");
    expect(appui("F12")).toBeNull();
    expect(appui("F8", { shiftKey: true })).toBeNull();
    expect(appui("F4", { altKey: true })).toBeNull();
    expect(appui("é")).toBeNull();
  });
  it("garde les choix du joueur, sauf une touche du jeu ou un double", () => {
    const avec = (id: string, k: string) => ({
      ...r.DEPART,
      clavier: { ...r.DEPART.clavier, [id]: k },
    });
    expect(r.completer(avec("vitesse", "V"), jeu).clavier.vitesse).toBe("V");
    const { redemarrer: _nouvelle, ...anciens } = r.DEPART.clavier;
    const prise = r.completer({ ...r.DEPART, clavier: { ...anciens, vitesse: "Shift+F9" } }, jeu).clavier;
    expect([prise.vitesse, prise.redemarrer]).toEqual(["Shift+F9", null]);
    expect(r.completer(avec("vitesse", "D"), jeu).clavier.vitesse).toBe("F6");
    expect(r.completer(avec("vitesse", "F5"), jeu).clavier).toEqual(r.DEPART.clavier);
  });
  it("ne donne jamais Select comme second bouton", () =>
    expect(r.completer({ manette: { menu: 8 } }, jeu).manette.menu).toBeNull());
});
