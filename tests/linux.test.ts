import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { describe, expect, it, vi } from "vitest";
import { base, req } from "./aide";

const { dezipper } = req("../electron/lib/linux/archives.cjs");

/** Un zip fabriqué ici : un fichier serré ou non par nom. */
function zip(fichiers: Record<string, string>) {
  const corps: Buffer[] = [];
  const liste: Buffer[] = [];
  let place = 0;
  Object.entries(fichiers).forEach(([nom, texte], i) => {
    const contenu = i % 2 ? zlib.deflateRawSync(texte) : Buffer.from(texte);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(Buffer.byteLength(nom), 26);
    const entree = Buffer.alloc(46);
    entree.writeUInt32LE(0x02014b50, 0);
    entree.writeUInt16LE(i % 2 ? 8 : 0, 10);
    entree.writeUInt32LE(contenu.length, 20);
    entree.writeUInt16LE(Buffer.byteLength(nom), 28);
    entree.writeUInt32LE(place, 42);
    corps.push(local, Buffer.from(nom), contenu);
    liste.push(entree, Buffer.from(nom));
    place += 30 + Buffer.byteLength(nom) + contenu.length;
  });
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0);
  fin.writeUInt16LE(Object.keys(fichiers).length, 10);
  fin.writeUInt32LE(place, 16);
  return Buffer.concat([...corps, ...liste, fin]);
}

describe("Linux : les archives", () => {
  const archive = path.join(base, "essai.zip");
  it("ouvre un zip, avec ses dossiers et ses accents", async () => {
    fs.writeFileSync(
      archive,
      zip({ "seul.txt": "un", "sous/dossier/é.txt": "deux".repeat(99), "vide/": "" }),
    );
    const sortie = path.join(base, "sortie");
    await dezipper(archive, sortie);
    expect(fs.readFileSync(path.join(sortie, "seul.txt"), "utf8")).toBe("un");
    expect(fs.readFileSync(path.join(sortie, "sous/dossier/é.txt"), "utf8")).toBe("deux".repeat(99));
    expect(fs.statSync(path.join(sortie, "vide")).isDirectory()).toBe(true);
  });
  it("n'écrit jamais hors du dossier", async () => {
    fs.writeFileSync(archive, zip({ "../dehors.txt": "x" }));
    await expect(dezipper(archive, path.join(base, "sortie"))).rejects.toThrow(/refusé/);
    expect(fs.existsSync(path.join(base, "dehors.txt"))).toBe(false);
  });
});

it.runIf(process.platform === "linux")("Linux : lit la mémoire d'un programme lancé ici", async () => {
  const processus = req("../electron/lib/plateforme/index.cjs").processus;
  const code = `const b = Buffer.alloc(8 << 20); b.write("TEMOIN-CARTOUCHE", 4096);
    console.log("pret"); setInterval(() => b[0], 1000);`;
  const enfant = spawn(process.execPath, ["-e", code]);
  try {
    await new Promise((ok) => enfant.stdout.once("data", ok));
    const ouvert = processus.ouvrir(enfant.pid);
    const trouve = [...processus.zones(ouvert, 8 << 20)].some(({ base: debut, taille }) =>
      processus.lire(ouvert, debut, Math.min(taille, 64 << 20))?.includes("TEMOIN-CARTOUCHE"),
    );
    expect(trouve).toBe(true);
    expect(processus.lire(ouvert, 0, 16)).toBe(null);
    processus.fermer(ouvert);
  } finally {
    enfant.kill();
  }
});

describe.runIf(process.platform === "linux")("touches envoyées à l'émulateur", () => {
  // Un groupe sauté est quand même lu : sous Windows, ce fichier ne se charge pas.
  const fenetre = process.platform === "linux" && req("../electron/lib/linux/premier-plan.cjs");

  it("remplace F13 à F24, absentes de Linux, par Maj + Ctrl + F1 à F12", () => {
    const [touche, qt] = fenetre.reservee(13);
    expect(touche).toEqual({ signe: 0xffbe, etat: 5 });
    expect(qt).toBe(0x01000030 + 0x06000000);
    expect(fenetre.reservee(24)[0].signe).toBe(0xffc9);
  });

  it("donne à chaque touche de la DS un signe différent", () => {
    const { DS, completer } = req("../electron/lib/touches.cjs");
    const { clavier } = completer();
    const signes = DS.map((x: { clavier: string }) => fenetre.versWindows(clavier[x.clavier]).signe);
    expect(new Set(signes).size).toBe(DS.length);
    expect(signes.every((s: number) => (s >= 0x20 && s < 0x7f) || s >= 0xff00)).toBe(true);
  });
});

it.skipIf(process.platform !== "linux")("place le jeu avec la largeur et la hauteur de la page", () => {
  const chemin = req.resolve("electron");
  const vrai = req.cache[chemin];
  req.cache[chemin] = { exports: { screen: { getDisplayMatching: () => ({ scaleFactor: 1.5 }) } } } as any;
  const { surEcran } = req("../electron/lib/plateforme/linux/cadre.cjs");
  if (vrai) req.cache[chemin] = vrai;
  else delete req.cache[chemin];
  expect(surEcran(null, { x: 9, y: 9, width: 1000, height: 600 })).toEqual({
    x: 0,
    y: 0,
    width: 1500,
    height: 900,
  });
});

describe.skipIf(process.platform !== "linux")("Autres émulateurs", () => {
  it("trouve les sauvegardes d'Azahar et de RetroArch, la plus récente d'abord", () => {
    const { chercher } = req("../electron/lib/autres-emulateurs.cjs");
    const { TITRES_3DS } = req("../electron/lib/rom.cjs");
    const azahar = path.join(base, "azahar-emu");
    const zeros = "0".repeat(32);
    const jeu = path.join(azahar, "sdmc", "Nintendo 3DS", zeros, zeros, "title", "00040000");
    const main = path.join(jeu, TITRES_3DS[0].slice(8).toLowerCase(), "data", "00000001", "main");
    const srm = path.join(base, "retroarch", "mGBA", "jeu.srm");
    for (const [fichier, date] of [
      [main, 1000],
      [srm, 2000],
    ] as const) {
      fs.mkdirSync(path.dirname(fichier), { recursive: true });
      fs.writeFileSync(fichier, "x");
      fs.utimesSync(fichier, date, date);
    }
    const trouves = chercher([], { azahar: [azahar], retroarch: [path.join(base, "retroarch")] });
    expect(trouves.map((x: { chemin: string }) => x.chemin)).toEqual([srm, main]);
  });
});

describe.skipIf(process.platform !== "linux")("AppImage", () => {
  const { sansAppImage, remplacer, relance } = req("../electron/lib/linux/appimage.cjs");
  const dossier = path.join(base, "appimage");
  const cible = path.join(dossier, "Cartouche 1.AppImage");
  const attendre = async (fichier: string) => {
    for (let i = 0; i < 100 && !fs.existsSync(fichier); i++) await new Promise((r) => setTimeout(r, 50));
  };

  it("rend aux émulateurs l'environnement du joueur", () => {
    const env = {
      APPDIR: "/tmp/.mount_x",
      PATH: "/tmp/.mount_x:/tmp/.mount_x/usr/sbin:/usr/bin",
      LD_LIBRARY_PATH: "/tmp/.mount_x/usr/lib",
      HOME: "/home/a",
    };
    expect(sansAppImage(env)).toEqual({ APPDIR: "/tmp/.mount_x", PATH: "/usr/bin", HOME: "/home/a" });
    expect(sansAppImage({ PATH: "/usr/bin:" })).toEqual({ PATH: "/usr/bin:" });
  });

  it("remplace l'ancienne version, puis la rouvre une fois l'appli fermée", async () => {
    fs.mkdirSync(dossier, { recursive: true });
    const nouvelle = path.join(dossier, "nouvelle");
    const temoin = path.join(dossier, "ouverte");
    fs.writeFileSync(cible, "ancienne");
    fs.writeFileSync(nouvelle, `#!/bin/sh\ntouch "${temoin}"\n`);
    remplacer(nouvelle, cible);
    const appli = spawn("sleep", ["30"]);
    const [commande, parametres, env] = relance(cible, appli.pid);
    spawn(commande, parametres, { env });
    await new Promise((r) => setTimeout(r, 500));
    expect(fs.existsSync(temoin)).toBe(false);
    appli.kill();
    await attendre(temoin);
    expect(fs.existsSync(temoin)).toBe(true);
  });

  it("garde l'ancienne version si le remplacement échoue", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fs.writeFileSync(cible, "ancienne");
    expect(() => remplacer(path.join(dossier, "absente"), cible)).toThrow("page GitHub");
    expect(fs.readFileSync(cible, "utf8")).toBe("ancienne");
  });
});
