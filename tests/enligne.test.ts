import { beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { base, req } from "./aide";
import { creerEchange, type EtatEchange } from "../src/enligne/echange";
import { lireMessage, type Message } from "../src/enligne/messages";
import { cleCommune, graine, lireCode, montrerCode, nouveauCode } from "../src/enligne/secrets";

const amis = req("../electron/lib/amis.cjs");
const banque = req("../electron/lib/banque.cjs");
const colis = req("../electron/lib/colis.cjs");
const echange = req("../electron/appli/echange.cjs");

const { outil } = banque;
/** Un Draco fabriqué pour les essais, au format des jeux GBA. */
const DRACO =
  "k6WnSjkwCt/O3ejdof8AAAAAAgLD5+HV4NXqAAT0AACUAA0AKrUIAAAAAAAhAC0AoAA5ACMoHg8AFAAAAAAAAAAAAAAAEIUhWbHrDgAAAAA=";
const vider = (...noms: string[]) => noms.forEach((nom) => fs.rmSync(path.join(base, nom), { force: true }));

describe("Amis", () => {
  const ID = "a".repeat(22);
  const CLE = "0".repeat(64);
  beforeEach(() => vider("enligne.json"));

  it("nettoie un pseudo", () => {
    expect(amis.nettoyer("  Léa\n\u202e  la \u0007 Rouge ")).toBe("Léa la Rouge");
    expect([...amis.nettoyer("😀".repeat(40))].length).toBe(16);
    expect(() => amis.nommer(" \n ")).toThrow(/pseudo/);
  });
  it("garde un ami une seule fois, avec la dernière clé", () => {
    amis.noter({ id: ID, pseudo: "Léa", cle: CLE });
    amis.noter({ id: ID, pseudo: "Léa2", cle: "1".repeat(64) });
    expect(amis.profil().amis).toMatchObject([{ id: ID, pseudo: "Léa2", cle: "1".repeat(64) }]);
    amis.oublier(ID);
    expect(amis.profil().amis).toEqual([]);
  });
  it("refuse une identité inventée", () => {
    expect(() => amis.noter({ id: "../x", pseudo: "x", cle: CLE })).toThrow();
    expect(() => amis.noter({ id: ID, pseudo: "x", cle: "x" })).toThrow();
  });
});

describe("Codes et secrets", () => {
  it("relit un code écrit à la main", () => {
    const code = nouveauCode();
    expect(lireCode(montrerCode(code).toLowerCase())).toBe(code);
    expect(lireCode("ABCD-EFG")).toBe(null);
    expect(lireCode("ABCD-EF0H")).toBe(null);
  });
  it("donne la même clé aux deux joueurs", async () => {
    const [mienne, sienne] = [graine(), graine()];
    expect(await cleCommune(mienne, sienne)).toBe(await cleCommune(sienne, mienne));
  });
});

describe("Le Pokémon reçu", () => {
  const bon = { octets: DRACO, generation: 3, jeu: "emeraude", chromatiques: 512, propre: null };
  const propre = {
    types: ["FIRE"],
    base: [1, 2, 3, 4, 5, 6],
    talent: 4,
    niveau: 50,
    attaques: [{ type: "ICE", pp: 10, autre: "x" }, { type: "<b>", pp: 1 }, null],
  };
  it("ne garde que ce qui est connu", () => {
    expect(colis.deballer({ ...bon, run: "secret", jeu: "inconnu", chromatiques: -1 })).toEqual({
      octets: DRACO,
      generation: 3,
      propre: null,
    });
    expect(colis.deballer({ ...bon, propre }).propre.attaques).toEqual([{ type: "ICE", pp: 10 }, null, null]);
  });
  it("refuse ce qui est abîmé", () => {
    for (const recu of [
      null,
      { ...bon, octets: DRACO.slice(4) },
      { ...bon, octets: 12 },
      { ...bon, generation: 9 },
      { ...bon, generation: "toString" },
      { ...bon, propre: { ...propre, types: ["<script>"] } },
      { ...bon, propre: { ...propre, base: [1, 2] } },
    ])
      expect(() => colis.deballer(recu)).toThrow(/abîmé/);
  });
  it("n'échange pas un Pokémon de hack, dans un sens comme dans l'autre", () => {
    const hack = { ...bon, jeu: "boundless-black-2" };
    expect(() => colis.emballer(hack)).toThrow(/ne s'échange pas/);
    expect(() => colis.deballer(hack)).toThrow(/abîmé/);
  });
  it("n'envoie rien sur la run", () => {
    const envoye = colis.emballer({ ...bon, run: "id", nomRun: "Ma run", date: 1 });
    expect(Object.keys(envoye).sort()).toEqual(["chromatiques", "generation", "jeu", "octets", "propre"]);
  });
});

// L'outil se compile à part (npm run build:banque).
describe.skipIf(!fs.existsSync(outil))("Échange dans la banque", () => {
  const recu = { octets: DRACO, generation: 3, jeu: "emeraude", propre: null };
  const rangees = () => banque.boites()[0].places.map((p: any) => p?.octets ?? null);
  const ID = `${"a".repeat(36)} ${"b".repeat(36)}`;
  const demande = { id: ID, ami: "lea", boite: 0, place: 1, octets: "MOI", recu, pseudo: "Léa" };
  beforeEach(() => {
    vider("banque.json", "echange.json", "echanges.json");
    banque.ranger([
      { octets: "AVANT", generation: 3 },
      { octets: "MOI", generation: 3 },
    ]);
  });

  it("ne retire rien avant la fin, puis remplace à la même place", async () => {
    await echange.preparer(demande);
    expect(rangees().slice(0, 3)).toEqual(["AVANT", "MOI", null]);
    expect(fs.readdirSync(path.join(base, "copies", "banque", "echanges")).length).toBeGreaterThan(0);
    banque.echanger("MOI", { ...recu, ami: "Léa" });
    expect(rangees().slice(0, 3)).toEqual(["AVANT", DRACO, null]);
  });
  it("attend l'autre après une coupure, sans rien doubler", async () => {
    await echange.preparer(demande);
    expect([echange.suspendre(), echange.suspendre()]).toEqual([true, false]);
    expect(rangees().slice(0, 3)).toEqual(["AVANT", "MOI", null]);
    expect(() => echange.emballer(0, 1)).toThrow(/Léa/);
    expect(echange.trancher("un autre", ID, true)).toBe(false);
    expect([echange.trancher("lea", ID, true), echange.trancher("lea", ID, true)]).toEqual([true, false]);
    expect(rangees().slice(0, 3)).toEqual(["AVANT", DRACO, null]);
    expect(echange.repondre("lea", ID)).toBe("conclu");
  });
  it("rend le Pokémon si l'autre n'a rien échangé", async () => {
    await echange.preparer(demande);
    echange.suspendre();
    echange.trancher("lea", ID, false);
    expect(rangees().slice(0, 3)).toEqual(["AVANT", "MOI", null]);
    expect(() => echange.emballer(0, 1)).not.toThrow();
  });
  it("ne revient pas sur un échange refusé", async () => {
    expect(echange.repondre("lea", ID)).toBe("refuse");
    await expect(echange.preparer(demande)).rejects.toThrow(/existe plus/);
  });
  it("ne double rien si l'appli se ferme juste après l'échange", async () => {
    await echange.preparer(demande);
    banque.echanger("MOI", recu);
    echange.suspendre();
    echange.repondre("lea", ID);
    expect(rangees().filter(Boolean)).toEqual(["AVANT", DRACO]);
  });
  it("refuse un Pokémon dont la somme de contrôle est fausse", async () => {
    const octets = Buffer.from(DRACO, "base64");
    octets[40] ^= 0xff;
    const abime = { ...recu, octets: octets.toString("base64") };
    await expect(echange.preparer({ ...demande, recu: abime })).rejects.toThrow(/abîmé/);
    expect(fs.existsSync(path.join(base, "echange.json"))).toBe(false);
  });
  it("refuse si le Pokémon donné n'est plus à sa place", async () => {
    await expect(echange.preparer({ ...demande, place: 0 })).rejects.toThrow(/place/);
  });
});

describe("Messages", () => {
  it("ignore ce qui n'est pas prévu", () => {
    expect(lireMessage({ genre: "poser", numero: 1, colis: null })).toBeTruthy();
    for (const recu of [
      null,
      3,
      {},
      { genre: "toString" },
      { genre: "pret", moi: 1 },
      { genre: "poser", numero: -1 },
      { genre: "valider", moi: 1, toi: 1 },
      { genre: "question", echange: "x" },
    ])
      expect(lireMessage(recu)).toBe(null);
  });
});

/** Un joueur sans réseau ni disque : sa banque tient dans une liste. */
function joueur(sien: string) {
  const vie = {
    banque: [sien],
    abri: null as string | null,
    id: "",
    attente: "",
    conclus: [] as string[],
    echoue: "",
    etat: null as unknown as EtatEchange,
    envoyer: (_message: Message) => {},
  };
  const conclure = (id: string) => {
    vie.banque = [vie.abri!];
    vie.abri = null;
    vie.attente = "";
    vie.conclus.push(id);
  };
  const reponses: Record<string, (...parametres: any[]) => unknown> = {
    emballerPokemon: () => ({ octets: sien, generation: 3 }),
    regarderPokemon: (recu) => ({ nom: recu.octets }),
    preparerEchange: ({ recu, id }) => (vie.id = id) && (vie.abri = recu.octets) && true,
    abandonnerEchange: () => ((vie.abri = null), true),
    conclureEchange: () => {
      conclure(vie.id);
      return { boites: [], parties: [] };
    },
    suspendreEchange: () => (vie.attente = vie.id) && true,
  };
  const table = creerEchange({
    ami: "ami",
    attend: () => {},
    pseudo: "Autre",
    envoyer: (message) => vie.envoyer(message),
    agir: async (nom, ...parametres) => (vie.echoue === nom ? undefined : reponses[nom](...parametres)),
    change: (etat) => (vie.etat = etat),
  });
  const poser = () => table.poser({ boite: 0, place: 0 }, { nom: sien } as any);
  return Object.assign(vie, { table, poser, conclure });
}

const laisserFaire = async () => {
  for (let i = 0; i < 60; i++) await Promise.resolve();
};

/** Les deux joueurs se retrouvent : celui qui attend demande à l'autre. */
function retrouver(demandeur: ReturnType<typeof joueur>, autre: ReturnType<typeof joueur>) {
  const id = demandeur.attente;
  if (!id) return;
  if (autre.attente === id) autre.conclure(id);
  if (autre.conclus.includes(id)) demandeur.conclure(id);
  demandeur.attente = "";
}

/** « couperApres » : le lien tombe après ce nombre de messages. */
async function deuxJoueurs(couperApres = Infinity) {
  const a = joueur("A");
  const b = joueur("B");
  let passes = 0;
  const relier = (de: typeof a, vers: typeof a) => {
    de.envoyer = (message) => {
      if (passes++ < couperApres) void vers.table.recevoir(message);
    };
  };
  relier(a, b);
  relier(b, a);
  a.poser();
  b.poser();
  await laisserFaire();
  return { a, b, passes: () => passes };
}

describe("Déroulement d'un échange", () => {
  it("échange quand les deux valident", async () => {
    const { a, b } = await deuxJoueurs();
    a.table.valider();
    await laisserFaire();
    expect([a.banque, b.banque]).toEqual([["A"], ["B"]]);
    expect(b.etat.ilValide).toBe(true);
    b.table.valider();
    await laisserFaire();
    expect([a.banque, b.banque]).toEqual([["B"], ["A"]]);
    expect(a.etat).toMatchObject({ etape: "fini", mien: null, sien: null });
  });
  it("annule les accords si une offre change", async () => {
    const { a, b } = await deuxJoueurs();
    a.table.valider();
    await laisserFaire();
    b.poser();
    b.table.valider();
    await laisserFaire();
    expect(a.etat.jeValide).toBe(false);
    expect([a.banque, b.banque]).toEqual([["A"], ["B"]]);
  });
  it("survit aux deux joueurs qui agissent en même temps", async () => {
    const { a, b } = await deuxJoueurs();
    a.table.valider();
    b.table.retirer();
    a.poser();
    await laisserFaire();
    expect([a.etat.etape, b.etat.etape]).toEqual(["choix", "choix"]);
    expect([a.banque, b.banque, a.abri, b.abri]).toEqual([["A"], ["B"], null, null]);
  });
  it("revient au choix si l'un des deux ne peut pas ranger", async () => {
    const { a, b } = await deuxJoueurs();
    b.echoue = "preparerEchange";
    a.table.valider();
    b.table.valider();
    await laisserFaire();
    expect([a.etat.etape, b.etat.etape]).toEqual(["choix", "choix"]);
    expect([a.banque, b.banque, a.abri]).toEqual([["A"], ["B"], null]);
  });
  it("ne perd ni ne double aucun Pokémon, quel que soit le moment de la coupure", async () => {
    const complet = await deuxJoueurs();
    complet.a.table.valider();
    complet.b.table.valider();
    await laisserFaire();
    for (let coupure = 2; coupure <= complet.passes(); coupure++) {
      const { a, b } = await deuxJoueurs(coupure);
      a.table.valider();
      b.table.valider();
      await laisserFaire();
      a.table.couper();
      b.table.couper();
      await laisserFaire();
      retrouver(a, b);
      retrouver(b, a);
      const partout = [...a.banque, ...b.banque].sort();
      expect(partout, `coupure ${coupure}`).toEqual(["A", "B"]);
    }
  });
  it("n'attend pas l'autre pour toujours", async () => {
    vi.useFakeTimers();
    const { a, b } = await deuxJoueurs(4);
    a.table.valider();
    b.table.valider();
    await laisserFaire();
    vi.advanceTimersByTime(31_000);
    await laisserFaire();
    vi.useRealTimers();
    expect([a.etat.etape, b.etat.etape]).not.toContain("envoi");
  });
});
