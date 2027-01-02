import { beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { base, req } from "./aide";

const banque = req("../electron/lib/banque.cjs");
const evenements = req("../electron/appli/evenements.cjs");

type Evenement = { generation: number; numero: number; espece: number; titre: string; attaques: string[] };

// L'outil se compile à part (npm run build:banque).
describe.skipIf(!fs.existsSync(banque.outil))("Événements", () => {
  beforeEach(() => fs.rmSync(path.join(base, "banque.json"), { force: true }));

  it("couvre les jeux GBA, DS et 3DS, une fois chaque distribution", async () => {
    const liste: Evenement[] = await evenements.lister();
    expect([...new Set(liste.map((e) => e.generation))]).toEqual([3, 4, 5, 6, 7]);
    expect(new Set(liste.map((e) => `${e.generation}-${e.numero}`)).size).toBe(liste.length);
    expect(liste.some(({ titre }) => titre === "C'est Darkrai!")).toBe(true);
  });
  it("range le Pokémon choisi dans la banque", async () => {
    const liste: Evenement[] = await evenements.lister();
    const keldeo = liste.find((e) => e.generation === 5 && e.espece === 647)!;
    const { texte, vue } = await evenements.recuperer(5, keldeo.numero);
    expect(texte).toBe("Keldeo est dans ta banque.");
    const recu = vue.boites[0].places[0];
    expect(recu).toMatchObject({ espece: 647, generation: 5 });
    expect(recu.attaques.length).toBe(4);
  });
  it("refuse un événement qui n'existe pas", async () => {
    await expect(evenements.recuperer(5, 99999)).rejects.toThrow(/introuvable/);
  });
});
