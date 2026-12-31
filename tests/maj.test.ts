import fs from "fs";
import os from "os";
import path from "path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { req } from "./aide";

const maj = req("../electron/lib/maj.cjs");
const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "cartouche-maj-"));
afterAll(() => fs.rmSync(dossier, { recursive: true, force: true }));

describe("Mise à jour : installateur refusé par Windows", () => {
  it.each(["illisible.exe", "absent.exe"])("%s : le message dit quoi faire", async (nom) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    if (nom === "illisible.exe") fs.writeFileSync(path.join(dossier, nom), "rien d'exécutable");
    await expect(maj.demarrer(path.join(dossier, nom), [])).rejects.toThrow("page GitHub");
  });
});
