import { execFileSync, spawn } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { req } from "./aide";

const { outils, extraire, mettreEnPlace } = req("../electron/lib/outils.cjs");
const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "cartouche-outils-"));
const surWindows = process.platform === "win32";
const windows = process.env.SystemRoot;
const environnement = { ...process.env };

/** Un Windows dont l'outil d'archive échoue toujours, comme celui de Windows 10 devant un .7z. */
beforeAll(() => {
  fs.mkdirSync(path.join(dossier, "System32"));
  process.env.SystemRoot = dossier;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterAll(() => {
  if (windows === undefined) delete process.env.SystemRoot;
  else process.env.SystemRoot = windows;
  vi.unstubAllGlobals();
  fs.rmSync(dossier, { recursive: true, force: true });
});

it.runIf(surWindows)("Un .7z que Windows n'ouvre pas passe par 7-Zip", async () => {
  const demandes: string[] = [];
  vi.stubGlobal("fetch", async (adresse: string) => {
    demandes.push(adresse);
    throw new Error("hors ligne");
  });
  await expect(extraire(outils.mgba, "archive", dossier)).rejects.toThrow("7-Zip");
  expect(demandes).toEqual([expect.stringMatching(/ip7z\/7zip.*7zr\.exe$/)]);
});

it.skipIf(process.platform === "linux")("Un .zip abîmé n'appelle pas 7-Zip", async () => {
  const appel = vi.fn();
  vi.stubGlobal("fetch", appel);
  await expect(extraire(outils.melonds, "archive", dossier)).rejects.toThrow("extraire melonDS");
  expect(appel).not.toHaveBeenCalled();
});

it.runIf(process.platform === "darwin")("Prépare l'outil une fois extrait, si Mac le demande", async () => {
  const contenu = path.join(dossier, "a-ranger");
  const [archive, vers] = [`${contenu}.zip`, `${contenu}-pret`];
  fs.mkdirSync(contenu);
  fs.writeFileSync(path.join(contenu, "outil"), "contenu");
  execFileSync("/usr/bin/ditto", ["-c", "-k", contenu, archive]);
  const vus: string[][] = [];
  const preparer = async (ou: string) => void vus.push(fs.readdirSync(ou));
  await extraire({ nom: "Outil", url: archive, preparer }, archive, vers);
  expect(vus).toEqual([["outil"]]);
  const refuser = () => Promise.reject(new Error("refus"));
  const refus = extraire({ nom: "Outil", url: archive, preparer: refuser }, archive, vers);
  await expect(refus).rejects.toThrow("extraire Outil");
});

/** Un programme qui lit un fichier du dossier, comme un antivirus : Windows refuse alors de le déplacer. */
async function occuper(fichier: string, duree: number, partage = "Read") {
  const commande = `$f=[IO.File]::Open('${fichier}','Open','Read','${partage}');'ouvert';Start-Sleep -Milliseconds ${duree};$f.Close()`;
  const lecteur = spawn("powershell", ["-NoProfile", "-Command", commande], { env: environnement });
  const fini = new Promise((resoudre) => lecteur.on("exit", resoudre));
  await new Promise((resoudre) => lecteur.stdout.once("data", resoudre));
  expect(() => fs.renameSync(path.dirname(fichier), `${path.dirname(fichier)}-ailleurs`)).toThrow();
  return { fini };
}

const extrait = (nom: string) => {
  const chemin = path.join(dossier, nom);
  fs.mkdirSync(chemin);
  fs.writeFileSync(path.join(chemin, "outil.jar"), "contenu");
  const outil = {
    nom: "Outil",
    dossier: () => `${chemin}-pret`,
    pret: () => fs.existsSync(path.join(`${chemin}-pret`, "outil.jar")),
  };
  return { chemin, outil };
};

it.runIf(surWindows)(
  "Attend que l'antivirus lâche un fichier, puis installe l'outil",
  async () => {
    const { chemin, outil } = extrait("court");
    const { fini } = await occuper(path.join(chemin, "outil.jar"), 2000);
    await mettreEnPlace(outil, chemin);
    expect(outil.pret()).toBe(true);
    expect(fs.existsSync(chemin)).toBe(false);
    await fini;
  },
  30_000,
);

it.runIf(surWindows)(
  "Copie l'outil si le fichier reste lu trop longtemps",
  async () => {
    const { chemin, outil } = extrait("copie");
    const { fini } = await occuper(path.join(chemin, "outil.jar"), 4000);
    await mettreEnPlace(outil, chemin, 600);
    expect(outil.pret()).toBe(true);
    await fini;
  },
  30_000,
);

it.runIf(surWindows)(
  "Dit clairement que l'installation est bloquée si le fichier n'est jamais lâché",
  async () => {
    const { chemin, outil } = extrait("long");
    const { fini } = await occuper(path.join(chemin, "outil.jar"), 4000, "None");
    await expect(mettreEnPlace(outil, chemin, 600)).rejects.toThrow("Redémarre ton PC");
    await fini;
  },
  30_000,
);

it.skipIf(process.platform !== "linux")("Remplace un outil incomplet sous Linux", async () => {
  const { chemin, outil } = extrait("linux");
  fs.mkdirSync(outil.dossier());
  fs.writeFileSync(path.join(outil.dossier(), "reste"), "");
  await mettreEnPlace(outil, chemin);
  expect(fs.readdirSync(outil.dossier())).toEqual(["outil.jar"]);
  await expect(mettreEnPlace({ ...outil, pret: () => false }, chemin, 0)).rejects.toThrow("sur le disque");
});
