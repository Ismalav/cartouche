import { describe, expect, it } from "vitest";
import { req } from "./aide";

const { OBJETS, decrire } = req("../electron/lib/objets-evenement.cjs");

describe("Objets d'événement", () => {
  it("nomme chaque Pokémon de chaque jeu", () => {
    const jeux = { rs: "saphir", hgss: "heartgold", oras: "saphir-alpha", e: "emeraude", frlg: "rouge-feu" };
    for (const [famille, jeu] of Object.entries({ ...jeux, dp: "diamant", pt: "platine", nb: "noir" }))
      for (const numero of Object.keys(OBJETS[famille])) {
        const { pokemon, lieu } = decrire(jeu, Number(numero));
        expect(pokemon.every(({ nom }: { nom: string }) => nom)).toBe(true);
        expect(lieu).toBeTruthy();
      }
  });
  it("suit la version du jeu", () => {
    expect(decrire("rubis", 275).pokemon[0].nom).toBe("Latias");
    expect(decrire("saphir", 275).pokemon[0].nom).toBe("Latios");
    expect(decrire("noir", 574).pokemon[0].nom).toBe("Victini");
  });
  it("ne propose rien dans un jeu sans objet de ce genre", () => {
    expect(decrire("ultra-soleil", 275)).toBe(null);
  });
});

describe("Objets d'événement en pleine partie", () => {
  const { PLACES, donner } = req("../electron/lib/objets-en-jeu.cjs");
  const memoire = (taille: number, cle = 0) => {
    const octets = Buffer.alloc(taille);
    return {
      octets,
      sauvegarde: {
        cle,
        lire: async (ou: number, n: number) => Buffer.from(octets.subarray(ou, ou + n)),
        ecrire: async (ou: number, x: Buffer) => void x.copy(octets, ou),
      },
    };
  };
  it("sait placer chaque objet proposé", () => {
    for (const [famille, objets] of Object.entries(OBJETS))
      expect(Object.keys(PLACES[famille].signes).sort()).toEqual(Object.keys(objets as object).sort());
  });
  it("met le Passe Éon dans la première case libre, avec son signe", async () => {
    const { octets, sauvegarde } = memoire(0x4000, 0xbeef);
    octets.writeUInt16LE(259, 0x5d8);
    octets[0x1386] = 1;
    await donner(sauvegarde, "e", 275);
    await donner(sauvegarde, "e", 275);
    expect([octets.readUInt16LE(0x5dc), octets.readUInt16LE(0x5de) ^ 0xbeef]).toEqual([275, 1]);
    expect(octets.readUInt16LE(0x5e0)).toBe(0);
    expect(octets[0x1386]).toBe(9);
  });
  it("signe le Passe Liberté avec l'identifiant du dresseur", async () => {
    const { octets, sauvegarde } = memoire(0x24000);
    octets.writeUInt32LE(0x12345678, 0x19414);
    await donner(sauvegarde, "nb", 574);
    expect(octets.readUInt32LE(0x212bc)).toBe(0x1306e34e);
  });
  it("n'écrit rien tant que la partie n'est pas chargée", async () => {
    const { octets, sauvegarde } = memoire(0x4000);
    octets.fill(0xff);
    await expect(donner(sauvegarde, "e", 275)).rejects.toThrow();
    expect(octets.every((x) => x === 0xff)).toBe(true);
  });
});
