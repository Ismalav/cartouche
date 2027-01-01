import { execFileSync, spawnSync } from "node:child_process";
import { EventEmitter } from "node:events";
import fs from "node:fs";
import Module from "node:module";
import net from "node:net";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { base, req } from "./aide";

const PARTIES = Object.keys(req("../electron/lib/plateforme/index.cjs"));
const SYSTEMES = ["windows", "mac"];
const partie = (systeme: string, nom: string) => req(`../electron/lib/plateforme/${systeme}/${nom}.cjs`);

/** Chaque système appelle ses propres bibliothèques : ici, aucune n'est ouverte. */
const chargeur = Module as unknown as { _load: (nom: string, ...reste: unknown[]) => unknown };
const charger = chargeur._load;
const electron: { app: Record<string, unknown>; screen: object } = { app: {}, screen: {} };
beforeAll(() => {
  const rien = () => undefined;
  const koffi = { load: () => ({ func: () => rien }), struct: rien, proto: rien, sizeof: () => 0 };
  chargeur._load = function (nom, ...reste) {
    if (nom === "koffi") return koffi;
    if (nom === "electron") return electron;
    return charger.call(this, nom, ...reste);
  };
});
afterAll(() => {
  chargeur._load = charger;
});

describe("Couche plateforme", () => {
  it.each(PARTIES.filter((nom) => nom !== "paquets" && nom !== "manette" && nom !== "plantage"))(
    "« %s » offre la même chose sur les deux systèmes",
    (nom) => {
      const [windows, mac] = SYSTEMES.map((s) => Object.keys(partie(s, nom)).sort());
      expect(mac).toEqual(windows.filter((cle) => !["nomSortie", "codeDe"].includes(cle)));
    },
  );

  it("sait suivre les manettes et lire les arrêts partout", () => {
    for (const s of SYSTEMES) {
      expect(partie(s, "manette").suivre).toBeTypeOf("function");
      expect(partie(s, "plantage").recents).toBeTypeOf("function");
    }
  });

  it("prend chaque outil à une adresse officielle, avec son empreinte", () => {
    const tous = SYSTEMES.flatMap((s) => Object.values<any>(partie(s, "paquets")));
    for (const { url, sha256, temoin } of tous) {
      expect(url).toMatch(/^https:\/\/github\.com\/[\w-]+\/[\w-]+\/releases\/download\//);
      expect(sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(temoin).toBeTruthy();
    }
    expect(Object.keys(partie("windows", "paquets"))).toEqual(["azahar", "melonds", "mgba", "fvx"]);
    expect(Object.keys(partie("mac", "paquets"))).toEqual(["azahar", "melonds", "mgba", "fvx"]);
  });

  it("prend l'Azahar du processeur de ce Mac", () => {
    const { azahar } = partie("mac", "paquets");
    expect(azahar.url).toContain(process.arch === "x64" ? "macos-x86_64" : "macos-arm64");
    expect(azahar.temoin).toBe(partie("mac", "programme").exe("azahar"));
    // Un disque peut distinguer les majuscules.
    expect(azahar.temoin).toBe("Azahar.app/Contents/MacOS/azahar");
  });

  it("sait où mGBA range ses effets", () => {
    const [windows, mac] = SYSTEMES.map((s) => partie(s, "paquets").mgba.effets);
    expect([windows, mac]).toEqual(["shaders", "mGBA.app/Contents/Resources/shaders"]);
  });

  it("lance le Java livré avec le randomizer", () => {
    const [windows, mac] = SYSTEMES.map((s) => partie(s, "paquets").fvx);
    expect(windows).toMatchObject({ java: "java/bin/java.exe", argsJava: [] });
    expect(windows.executable).toBeUndefined();
    // Sur Mac, l'archive ne marque pas Java comme un programme.
    expect(mac).toMatchObject({ java: "java/bin/java", executable: "java/bin/java" });
    expect(mac.url).toContain(process.arch === "x64" ? "Mac_x86" : "Mac_ARM");
  });

  it("refuse seulement les chemins que Java ne lirait pas", () => {
    const [windows, mac] = SYSTEMES.map((s) => partie(s, "systeme").lisibleParJava);
    for (const lit of [windows, mac]) expect(lit("/jeux/Pokémon Diamant.nds")).toBe(true);
    for (const nom of ["/jeux/Poke\u0301mon.nds", "/jeux/ポケモン.nds"]) {
      expect(windows(nom)).toBe(false);
      expect(mac(nom)).toBe(true);
    }
  });

  it("garde les codes Windows des touches F", () => {
    const { F } = partie("windows", "fenetre");
    expect([4, 7, 8, 13, 17, 24].map(F)).toEqual([0x73, 0x76, 0x77, 0x7c, 0x80, 0x87]);
  });

  it("n'ajoute le réglage de Qt qu'à melonDS sur Mac", () => {
    expect(partie("windows", "programme").envMelon).toEqual({});
    expect(partie("mac", "programme").envMelon).toEqual({ QT_ENABLE_REGEXP_JIT: "0" });
  });

  it("garde mGBA hors du plein écran de macOS, et sans manette", () => {
    const [windows, mac] = SYSTEMES.map((s) => partie(s, "programme"));
    expect([windows.pleinEcranMgba, mac.pleinEcranMgba]).toEqual([1, 0]);
    expect(windows.envMgba).toEqual({});
    expect(mac.envMgba).toEqual({ SDL_JOYSTICK_MFI: "0", SDL_JOYSTICK_IOKIT: "0" });
  });

  it("garde Azahar hors du plein écran de macOS", () => {
    expect(SYSTEMES.map((s) => partie(s, "programme").pleinEcranAzahar)).toEqual([true, false]);
  });

  it("ne propose OpenGL que là où Azahar l'a", () => {
    const [windows, mac] = SYSTEMES.map((s) => partie(s, "carte").rendus);
    expect([windows, mac]).toEqual([["vulkan", "opengl"], ["vulkan"]]);
    const { retenir } = req("../electron/lib/carte.cjs");
    expect(["auto", "vulkan", "opengl"].map((x) => retenir(x, "opengl", windows))).toEqual([
      "opengl",
      "vulkan",
      "opengl",
    ]);
    // Un réglage venu d'un PC ne doit pas empêcher le jeu de démarrer.
    expect(["auto", "vulkan", "opengl"].map((x) => retenir(x, "vulkan", mac))).toEqual(
      Array(3).fill("vulkan"),
    );
  });

  it("ne propose le rendu logiciel de la DS que sur Mac, et garde OpenGL sans choix du joueur", () => {
    expect(SYSTEMES.map((s) => partie(s, "carte").rendusDs)).toEqual([["opengl"], ["opengl", "logiciel"]]);
    const { graphismesDe, reglerGraphismes } = req("../electron/appli/graphismes.cjs");
    const dessin = (possibles: string[]) => graphismesDe("platine", possibles).dessin;
    expect(dessin(["opengl", "logiciel"])).toBeUndefined();
    reglerGraphismes("platine", { dessin: "logiciel" }, ["opengl", "logiciel"]);
    expect(dessin(["opengl", "logiciel"])).toBe("logiciel");
    // Les mêmes données, relues sur un PC.
    expect(dessin(["opengl"])).toBeUndefined();
    expect(() => reglerGraphismes("platine", { dessin: "logiciel" }, ["opengl"])).toThrow();
  });

  it("nomme l'outil de la banque comme son système", () => {
    const [windows, mac] = SYSTEMES.map((s) => partie(s, "programme").outil("outil-banque"));
    expect([windows, mac]).toEqual(["outil-banque.exe", "outil-banque"]);
    // Dans l'appli installée, un programme ne se lance pas depuis l'archive.
    const { asarUnpack } = req("../electron-builder.config.cjs");
    expect(asarUnpack).toEqual(expect.arrayContaining([`electron/${windows}`, `electron/${mac}`]));
  });

  it("fabrique une application Mac signée localement, sans rien changer pour Windows", () => {
    const { mac, win } = req("../electron-builder.config.cjs");
    expect(win).toEqual({ target: ["dir"], icon: "build/icon.ico" });
    expect(mac.identity).toBe("-");
    // Avec une signature locale, le « hardened runtime » refuserait les bibliothèques d'Electron.
    expect(mac.hardenedRuntime).toBe(false);
    expect(fs.readFileSync(path.join("build", "icon.icns")).toString("latin1", 0, 4)).toBe("icns");
    // L'agent ne se charge pas sur un macOS plus ancien que celui pour lequel il est compilé.
    const agent = fs.readFileSync(path.join("scripts", "agent.cjs"), "utf8");
    expect(agent).toContain(`-mmacosx-version-min=${mac.minimumSystemVersion}`);
  });
});

describe("Retour à Cartouche quand son menu s'ouvre", () => {
  const appels: string[] = [];
  const fen = { focus: () => void appels.push("fenêtre"), isDestroyed: () => false };
  it("demande seulement le clavier sur Windows", async () => {
    appels.length = 0;
    await partie("windows", "cadre").reprendre(fen);
    expect(appels).toEqual(["fenêtre"]);
  });
  it("insiste sur Mac, où une simple demande peut être ignorée", async () => {
    appels.length = 0;
    let devant = 1;
    electron.app.focus = (choix: unknown) => {
      appels.push(JSON.stringify(choix));
      if (appels.length > 2) devant = process.pid;
    };
    const objc = partie("mac", "objc");
    const origine = objc.devant;
    objc.devant = () => devant;
    try {
      await partie("mac", "cadre").reprendre(fen);
    } finally {
      objc.devant = origine;
    }
    expect(appels).toEqual(['{"steal":true}', "fenêtre", '{"steal":true}', "fenêtre"]);
  });
});

it("transmet à l'agent le trou où se voit la fiche", async () => {
  const agents = partie("mac", "agents");
  const cadre = partie("mac", "cadre");
  const origine = agents.deFenetre;
  const recus: { trou: unknown; visible: boolean }[] = [];
  agents.deFenetre = () => ({ demander: async (_quoi: string, x: never) => void recus.push(x) });
  const rien = () => undefined;
  const fen = { getMediaSourceId: () => "window:9:0", on: rien, once: rien, isVisible: () => true };
  const cible = { x: 0, y: 0, l: 800, h: 480 };
  const poser = (decoupe: object | null) =>
    cadre.demander("poser", { parent: 9, jeux: [{ h: 7, cible, decoupe }] });
  try {
    cadre.poignee({ ...fen, isDestroyed: () => false, isMinimized: () => false });
    await poser({ l: 800, h: 480, trou: [600, 0, 800, 260] });
    await poser({ l: 800, h: 480, trou: null });
    await poser(null);
  } finally {
    agents.deFenetre = origine;
  }
  expect(recus.map(({ trou, visible }) => [trou, visible])).toEqual([
    [[600, 0, 800, 260], true],
    [null, true],
    [null, false],
  ]);
});

describe("Touches sur Mac", () => {
  const { F, appui, numeroQt, toucheQt } = req("../electron/lib/plateforme/mac/touches.cjs");
  const touches = req("../electron/lib/touches.cjs");

  it("connaît toutes les touches que le joueur peut choisir, sauf Verr. maj", () => {
    const inconnues = [16777235, 16777237, 16777234, 16777236, 16777220, 16777221, 16777219, 16777248]
      .concat([16777249, 16777222, 16777223, 16777232, 16777233, 16777238, 16777239, 32, 65, 201])
      .filter((code) => !appui(code, true));
    expect(inconnues).toEqual([]);
    expect(appui(16777252, true)).toBeNull();
    for (const code of Object.values<number>(touches.DEPART.clavier))
      expect(appui(code, true)).not.toBeNull();
  });
  it("envoie F13 à F24, même sans code de touche", () => {
    expect(appui(F(13), true)).toMatchObject({ car: 0xf710, code: 105, bas: true });
    expect(appui(F(24), false)).toMatchObject({ car: 0xf71b, code: 0xff, bas: false });
  });
  it("écrit les flèches et Contrôle comme melonDS les verra", () => {
    expect(numeroQt(16777235)).toBe(16777235 + 0x20000000);
    expect(numeroQt(16777249)).toBe(16777250);
    expect([65, 32, 16777248, 16777222].map(numeroQt)).toEqual([65, 32, 16777248, 16777222]);
  });
  it("écrit Contrôle comme mGBA la verra, et les flèches sans le pavé", () => {
    expect([16777235, 16777249, 16777221, 65].map(toucheQt)).toEqual([16777235, 16777250, 16777221, 65]);
    expect(partie("windows", "fenetre").toucheQt(16777249)).toBe(16777249);
  });
});

const surMac = process.platform === "darwin";

/** Une application minuscule, signée comme celles que macOS protège. */
function applicationProtegee(dossier: string, nom: string) {
  const application = path.join(dossier, `${nom}.app`);
  const programme = path.join(application, "Contents", "MacOS", nom);
  fs.mkdirSync(path.dirname(programme), { recursive: true });
  fs.copyFileSync("/usr/bin/true", programme);
  execFileSync("/usr/bin/codesign", ["--force", "--options", "runtime", "--sign", "-", application], {
    stdio: "ignore",
  });
  return application;
}
const signature = (application: string) =>
  spawnSync("/usr/bin/codesign", ["-dv", application], { encoding: "utf8" }).stderr;

describe.runIf(surMac)("Outils sur Mac", () => {
  it("ouvre une image disque comme une archive, sans son raccourci ni la laisser montée", async () => {
    const dossier = fs.mkdtempSync(path.join(base, "image-"));
    const [contenu, vers] = ["contenu", "vers"].map((nom) => path.join(dossier, nom));
    fs.mkdirSync(contenu);
    fs.mkdirSync(vers);
    applicationProtegee(contenu, "Essai");
    fs.symlinkSync("/Applications", path.join(contenu, "Applications"));
    const image = path.join(dossier, "outil.dmg");
    execFileSync("/usr/bin/hdiutil", ["create", "-quiet", "-srcfolder", contenu, image]);
    fs.renameSync(image, path.join(dossier, "outil.zip"));
    await partie("mac", "systeme").extraire(path.join(dossier, "outil.zip"), vers);
    expect(fs.readdirSync(vers)).toEqual(["Essai.app"]);
    expect(signature(path.join(vers, "Essai.app"))).toContain("(adhoc,runtime)");
    expect(execFileSync("/usr/bin/hdiutil", ["info"], { encoding: "utf8" })).not.toContain(dossier);
  }, 30_000);

  it("signe mGBA pour ce Mac, sinon macOS écarte l'agent", async () => {
    const dossier = fs.mkdtempSync(path.join(base, "signer-"));
    const application = applicationProtegee(dossier, "mGBA");
    expect(signature(application)).toContain("(adhoc,runtime)");
    await partie("mac", "paquets").mgba.preparer(dossier);
    expect(signature(application)).toContain("flags=0x2(adhoc)");
  }, 30_000);
});

it("lit un arrêt noté par macOS, sans chemin ni nom du joueur", async () => {
  const { lireRapport, recents } = partie("mac", "plantage");
  const detail = {
    procName: "melonDS",
    procPath: "/Users/camille/melonDS.app/Contents/MacOS/melonDS",
    exception: { type: "EXC_BAD_ACCESS", signal: "SIGBUS" },
    faultingThread: 0,
    threads: [{ frames: [{ imageIndex: 0 }, { imageIndex: 1 }, { imageIndex: 2 }] }],
    usedImages: [
      {},
      { name: "libsystem_kernel.dylib" },
      { name: "melonDS", CFBundleShortVersionString: "1.1", path: "/Users/camille/melonDS" },
    ],
  };
  const texte = `{"app_name":"melonDS"}\n${JSON.stringify(detail)}`;
  const attendu = { programme: "melonDS", module: "melonDS", version: "1.1", code: "SIGBUS" };
  expect(lireRapport(texte)).toEqual(attendu);
  const dossier = fs.mkdtempSync(path.join(base, "ips-"));
  fs.writeFileSync(path.join(dossier, "a.ips"), texte);
  fs.writeFileSync(path.join(dossier, "b.ips"), "abîmé");
  expect(await recents(["melonDS.app/Contents/MacOS/melonDS"], 60, dossier)).toEqual([attendu]);
  expect(await recents(["azahar.app/Contents/MacOS/azahar"], 60, dossier)).toEqual([]);
});

const AGENT = path.resolve("electron/agent.dylib");
it.runIf(process.platform === "darwin" && fs.existsSync(AGENT))(
  "fait croire à l'émulateur que macOS l'a lancé lui-même",
  () => {
    const dossier = path.resolve("node_modules/electron");
    const electronSeul = path.join(dossier, "dist", fs.readFileSync(path.join(dossier, "path.txt"), "utf8"));
    const env = { ...process.env, ELECTRON_RUN_AS_NODE: "1", DYLD_INSERT_LIBRARIES: AGENT };
    const parent = execFileSync(electronSeul, ["-p", "process.ppid"], { env });
    expect(String(parent).trim()).toBe("1");
  },
);

describe("Fermeture d'un émulateur", () => {
  const fermeture = req("../electron/lib/fermeture.cjs");
  const journal = req("../electron/lib/journal.cjs");
  const programme = () => {
    const arrets: unknown[] = [];
    return { arrets, processus: { pid: 2 ** 30, kill: (signal?: string) => arrets.push(signal) } };
  };

  it("note la durée d'une fermeture normale, sans rien arrêter", async () => {
    const { arrets, processus } = programme();
    let ouvert = true;
    setTimeout(() => (ouvert = false), 50);
    expect(await fermeture.suivre({ nom: "Essai", processus, ouvert: () => ouvert })).toBe(true);
    expect(arrets).toEqual([]);
    expect(journal.relire()).toContain("Essai s'est fermé normalement");
  });
  it("signale un programme qui tarde, puis l'arrête de force", async () => {
    const { arrets, processus } = programme();
    const delais = { alerte: 100, limite: 700 };
    expect(await fermeture.suivre({ nom: "Figé", processus, ouvert: () => true }, delais)).toBe(false);
    expect(arrets).toHaveLength(1);
    expect(journal.relire()).toMatch(/Figé ne s'est pas fermé après[^]*Figé arrêté de force après/);
  });
});

describe.runIf(process.platform !== "win32")("Dialogue avec l'agent", () => {
  const agents = req("../electron/lib/plateforme/mac/agents.cjs");

  it("garde les fenêtres annoncées, attend les réponses et nettoie à la fin", async () => {
    const agent = new agents.Agent();
    const processus = Object.assign(new EventEmitter(), { pid: 4242 });
    agents.suivre(processus, agent);
    expect(fs.statSync(agent.dossier).mode & 0o077).toBe(0);
    expect(await agent.demander("quitter")).toBeNull(); // pas encore là
    const prise = net.connect(agent.chemin);
    prise.on("data", (morceau) => {
      for (const ligne of String(morceau).trim().split("\n")) {
        const { id, quoi } = JSON.parse(ligne);
        if (quoi !== "muet") prise.write(JSON.stringify({ id, valeur: quoi.toUpperCase() }) + "\n");
      }
    });
    // Une ligne coupée en deux morceaux doit être recollée.
    prise.write('{"ev":"charge"}\n{"ev":"fenetres","fenetres":[{"n":7,"ti');
    expect(await agent.pret).toBe(true);
    prise.write('tre":"[w1]","l":10,"h":10}]}\n');
    expect(await agent.demander("poser")).toBe("POSER");
    expect(agents.deFenetre(7)).toBe(agent);
    const sansReponse = agent.demander("muet");
    processus.emit("exit", 0);
    expect(await sansReponse).toBeNull();
    expect([agents.de(4242), agents.deFenetre(7)]).toEqual([undefined, undefined]);
    expect(fs.existsSync(agent.dossier)).toBe(false);
  });
});
