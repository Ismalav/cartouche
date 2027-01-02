import { beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { base, req } from "./aide";

const banque = req("../electron/lib/banque.cjs");
const page = req("../electron/appli/banque.cjs");
const fichiers = req("../electron/appli/fichiers-pk.cjs");
const { deposer, envoyer, annuler } = req("../electron/appli/transfert.cjs");
const { emballer } = req("../electron/lib/colis.cjs");
const { notice } = req("../electron/lib/pokedex.cjs");
const { wav, pcm8, differencesGba } = req("../electron/lib/cris/onde.cjs");

const { outil } = banque;
/** Un Draco fabriqué pour les essais, au format des jeux GBA. */
const DRACO =
  "k6WnSjkwCt/O3ejdof8AAAAAAgLD5+HV4NXqAAT0AACUAA0AKrUIAAAAAAAhAC0AoAA5ACMoHg8AFAAAAAAAAAAAAAAAEIUhWbHrDgAAAAA=";

// L'outil se compile à part (npm run build:banque).
describe.skipIf(!fs.existsSync(outil))("Banque : les fichiers .pk", () => {
  beforeEach(() => fs.rmSync(path.join(base, "banque.json"), { force: true }));
  const ecrire = (nom: string, octets: Buffer) => {
    const chemin = path.join(base, nom);
    fs.writeFileSync(chemin, octets);
    return chemin;
  };

  it("importe puis exporte les mêmes octets, sans remplacer un fichier", async () => {
    const source = Buffer.from(DRACO, "base64");
    const { copies, vue } = await fichiers.importer([ecrire("draco.pk3", source)]);
    expect(copies).toBe(1);
    expect(vue.boites[0].places[0]).toMatchObject({ nom: "Draco", generation: 3, shiny: true });
    expect(fichiers.exporter(base, 0, 0)).toBe(1);
    expect(fichiers.exporter(base, 0, null)).toBe(1);
    const sortis = fs.readdirSync(base).filter((nom) => nom.startsWith("148 - "));
    expect(sortis.length).toBe(2);
    for (const nom of sortis) expect(fs.readFileSync(path.join(base, nom)).equals(source)).toBe(true);
  });
  it("refuse un fichier abîmé", async () => {
    const abime = Buffer.from(DRACO, "base64");
    abime[40] ^= 0xff;
    await expect(fichiers.importer([ecrire("abime.pk3", abime)])).rejects.toThrow(/lisible/);
    expect(banque.boites()[0].places.some(Boolean)).toBe(false);
  });
});

describe("Banque : envoyer vers un jeu", () => {
  it("protège les runs IronMon et strictes", () => {
    expect(page.refusDeRecevoir({ options: { ironmon: "kaizo" } })).toMatch(/IronMon/);
    expect(page.refusDeRecevoir({ options: {}, strict: true })).toMatch(/strict/);
    expect(page.refusDeRecevoir({ options: null })).toBe(null);
  });
  it("protège les runs en Soul Link, tant que le salon n'est pas quitté", () => {
    const dossier = path.join(base, "runs", "liee");
    fs.mkdirSync(dossier, { recursive: true });
    const noter = (lien: object) =>
      fs.writeFileSync(path.join(dossier, "soullink.json"), JSON.stringify(lien));
    noter({ code: "ABC" });
    expect(page.refusDeRecevoir({ id: "liee", options: {} })).toMatch(/Soul Link/);
    noter({ code: "ABC", quitte: true });
    expect(page.refusDeRecevoir({ id: "liee", options: {} })).toBe(null);
    noter({ code: null });
    expect(page.refusDeRecevoir({ id: "liee", options: {} })).toBe(null);
  });
  it("refuse une run inconnue", async () => {
    await expect(envoyer("absente", 0, 0)).rejects.toThrow(/n'existe plus/);
    await expect(deposer("absente", 0, 0)).rejects.toThrow(/n'existe plus/);
  });
});

describe("Banque : dans quel jeu est un Pokémon", () => {
  const lu = { numeroDresseur: 12345, eclat: 8, individuelles: [31, 0, 12, 5, 9, 30] };

  it("le reconnaît après une évolution ou un passage sur 3DS", () => {
    const evolue = { ...lu, espece: 26, niveau: 40, surnom: "Autre" };
    expect(banque.identite(evolue)).toBe(banque.identite(lu));
    expect(banque.identite({ ...lu, eclat: lu.eclat | 0x8000 })).toBe(banque.identite(lu));
    expect(banque.identite({ ...lu, individuelles: [30, 0, 12, 5, 9, 30] })).not.toBe(banque.identite(lu));
  });
  it("enlève de la banque ceux qui partent, et seulement eux", () => {
    fs.rmSync(path.join(base, "banque.json"), { force: true });
    banque.ranger(["AAAA", "BBBB", "CCCC"].map((octets) => ({ octets, generation: 3 })));
    banque.retirer(["AAAA", "CCCC"]);
    expect(
      banque
        .boites()[0]
        .places.map((p: any) => p?.octets ?? null)
        .slice(0, 4),
    ).toEqual([null, "BBBB", null, null]);
  });
  it("n'annule rien s'il n'y a pas eu d'envoi", async () => {
    await expect(annuler()).rejects.toThrow(/ne peut plus annuler/);
  });
  it("ne dit pas à un ami dans quelle partie il est", () => {
    expect(emballer({ octets: "AAAA", generation: 3, envoye: { run: "a" } })).not.toHaveProperty("envoye");
  });
});

describe("Pokédex", () => {
  const liste = (textes: Record<number, string>) => Array.from({ length: 722 }, (_, i) => textes[i] ?? "");
  const ecrirePokedex = (famille: string, premier: string, second: string) => {
    const langue = {
      categories: liste({ 25: "Pokémon Souris" }),
      descriptions: [liste({ 25: premier }), liste({ 25: second })],
    };
    fs.mkdirSync(path.join(base, "commun"), { recursive: true });
    const chemin = path.join(base, "commun", `pokedex-${famille}.json`);
    fs.writeFileSync(chemin, JSON.stringify({ fr: langue, en: langue }));
  };
  const jeu = (cle: string, famille: string) => ({ cle, famille, chemin: "" });

  it("prend le texte de la bonne version, ou d'un autre jeu s'il manque", () => {
    ecrirePokedex("xy", "texte de X", "texte de Y");
    ecrirePokedex("usum", "", "");
    expect(notice([jeu("y", "xy")], 25, "fr").texte).toBe("texte de Y");
    expect(notice([jeu("ultra-soleil", "usum"), jeu("x", "xy")], 25, "fr")).toEqual({
      categorie: "Pokémon Souris",
      texte: "texte de X",
      jeu: "x",
    });
    expect(notice([jeu("ultra-soleil", "usum")], 25, "fr").texte).toBe("");
  });
  it("ne dit rien d'un Pokémon plus récent que le jeu", () => {
    expect(notice([jeu("x", "xy"), jeu("platine", "pt")], 722, "fr")).toBe(null);
  });
});

describe("Cris", () => {
  it("écrit un fichier WAV de la bonne durée", () => {
    const son = wav(pcm8(Buffer.from([0, 127, 128, 255])), 8000);
    expect(son.toString("latin1", 0, 4) + son.toString("latin1", 8, 12)).toBe("RIFFWAVE");
    expect(son.readUInt32LE(40)).toBe(8);
    expect([0, 1, 2, 3].map((i) => son.readInt16LE(44 + 2 * i))).toEqual([0, 32512, -32768, -256]);
  });
  it("ajoute les écarts du format GBA", () => {
    const bloc = Buffer.alloc(33);
    bloc[0] = 10; // départ
    bloc[1] = 0x01; // +1
    bloc[2] = 0x2f; // +4, puis -1
    expect(differencesGba(bloc, 4).map((valeur: number) => valeur >> 8)).toEqual([10, 11, 15, 14]);
  });
});
