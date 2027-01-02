import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { base, req } from "./aide";

describe("Rapport de bug", () => {
  const { sansNoms } = req("../electron/lib/journal.cjs");
  const pc = { dossier: "C:\\Users\\Camille", pc: "SALON-PC" };
  it("ne garde ni le nom du joueur, ni celui de son PC, ni son adresse", () => {
    expect(sansNoms("C:\\Users\\Camille\\Documents\\jeu.nds", pc)).toBe("~\\Documents\\jeu.nds");
    expect(sansNoms("file:///c:/users/camille/x.js", pc)).toBe("file:///~/x.js");
    expect(sansNoms("Camille sur salon-pc, 82.64.1.9", pc)).toBe("[joueur] sur [pc], [adresse]");
  });
  it("laisse le reste intact", () => {
    expect(sansNoms("127.0.0.1 a refusé, version 1.17.0", pc)).toBe("127.0.0.1 a refusé, version 1.17.0");
  });
  it("garde la fin du journal d'un émulateur, même absent ou coupé net", () => {
    const { finDe } = req("../electron/lib/journal.cjs");
    const fichier = path.join(base, "azahar_log.txt");
    fs.writeFileSync(fichier, "un\r\ndeux\r\ntrois\r\nqua");
    expect(finDe(fichier, 2)).toBe("trois\nqua");
    expect(finDe(path.join(base, "absent.txt"))).toBe("");
  });
  it("compte les erreurs d'Azahar, sans celles que nos lectures provoquent", () => {
    const { erreursDe } = req("../electron/lib/journal.cjs");
    const fichier = path.join(base, "erreurs.txt");
    const lignes = [
      "[1.2] A <Info> rien",
      "[2.0] B <Error> disque",
      "[3.0] C <Critical> carte",
      "[9.6] B <Error> disque",
    ];
    fs.writeFileSync(fichier, [...lignes, "[10.0] RPC <Error> No target process selected, x"].join("\n"));
    expect(erreursDe(fichier)).toBe(
      "1 fois, dernière à 3 s : C <Critical> carte\n2 fois, dernière à 10 s : B <Error> disque",
    );
  });
});
