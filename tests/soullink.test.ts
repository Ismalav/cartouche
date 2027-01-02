import http from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { req } from "./aide";

const sl = req("../electron/lib/soullink.cjs");
const suivi = req("../electron/lib/suivi.cjs");

const joueur = (nom: string) => ({ joueur: nom, moi: [], amis: {}, prevenus: [], zones: {} }) as any;
const p = (pid: number, zone: number, x = {}) => ({ pid, zone, espece: pid, forme: 0, oeuf: false, ...x });
/** Fait passer l'état de l'un chez l'autre, par un vrai message chiffré. */
const passer = (de: any, a: any, cle: Buffer, ancien = false) => {
  return sl.accueillir(a, sl.dechiffrer(cle, sl.chiffrer(cle, sl.message(de, "bb2", false))), ancien);
};

describe("Soul Link", () => {
  const { cle, sujet } = sl.salon("ABCD-EFGH-JKMN");
  it("active les règles avec le préréglage Nuzlocke, même sans salon", () => {
    expect(sl.nuzlockeDOffice({ nomPrereglage: "Nuzlocke" }, false)).toBe(true);
    expect(sl.nuzlockeDOffice({ prereglage: "nuzlocke" }, false)).toBe(true);
    expect(sl.nuzlockeDOffice({ nomPrereglage: "Chaos" }, false)).toBe(false);
    expect(sl.nuzlockeDOffice({ nomPrereglage: "Chaos" }, true)).toBe(true);
  });
  it("laisse tranquilles une run déjà commencée et les Pokémon déjà attrapés", () => {
    expect(sl.nuzlockeDOffice({ nomPrereglage: "Nuzlocke", temps: 60000 }, false)).toBe(false);
    const a = { ...joueur("a"), nuzlocke: true };
    sl.noter(a, [p(1, 7), p(2, 7)], [], []);
    sl.accepterPresents(a);
    expect(sl.interdits(a).size).toBe(0);
    sl.croiser(a, 7, [], true);
    a.sauvages = [3];
    sl.noter(a, [p(1, 7), p(2, 7), p(3, 7)], [], []);
    expect([...sl.interdits(a).keys()]).toEqual([3]);
  });
  it("lit un code tapé à la main, et refuse les autres", () => {
    expect(sl.lireCode(" abcd efgh-jkmn ")).toBe("ABCD-EFGH-JKMN");
    const code = sl.nouveauCode();
    expect(sl.lireCode(code)).toBe(code);
    for (const x of ["", "ABCD", "ABCD-EFGH-JKM0", null]) expect(() => sl.lireCode(x)).toThrow(/salon/);
  });
  it("ne se lit qu'avec le bon code", () => {
    const x = sl.chiffrer(cle, sl.message(joueur("a"), "bb2", true));
    expect(sl.dechiffrer(cle, x)).toEqual({
      joueur: "a",
      jeu: "bb2",
      bonjour: true,
      parti: false,
      numero: expect.any(Number),
      nom: "",
      statut: null,
      pokemons: [],
    });
    expect(sl.dechiffrer(sl.salon("ABCD-EFGH-JKMP").cle, x)).toBe(null);
    expect(sl.dechiffrer(cle, "n'importe quoi")).toBe(null);
    expect(sl.dechiffrer(cle, sl.chiffrer(cle, { joueur: "a", jeu: "x", pokemons: [["a"]] }))).toBe(null);
    expect(sujet).toMatch(/^[-_A-Za-z0-9]{1,64}$/);
  });
  it("tient dans un message du relais, même avec une longue partie", () => {
    const l = joueur("0123456789ab");
    const e = Array.from({ length: 200 }, (_, i) => p(i * 7919, i % 170, { espece: (i * 337) % 1025 }));
    sl.noter(l, e, [], []);
    expect(sl.chiffrer(cle, sl.message(l, "bb2", false)).length).toBeLessThan(4096);
  });
  it("lie dans l'ordre les Pokémon d'une même zone", () => {
    const a = joueur("a");
    const b = joueur("b");
    expect(sl.noter(a, [p(1, 117), p(2, 124), p(3, 124), p(9, 5, { oeuf: true })], [], [])).toBe(true);
    expect(sl.noter(a, [p(1, 117), p(2, 124), p(3, 124)], [], [])).toBe(false);
    sl.noter(b, [p(11, 117), p(12, 124), p(13, 125)], [], []);
    passer(b, a, cle);
    expect(sl.paires(a).map((x: any) => [x.zone, x.moi?.espece, x.amis[0].pokemon?.espece])).toEqual([
      [117, 1, 11],
      [124, 2, 12],
      [124, 3, undefined],
      [125, undefined, 13],
    ]);
    // Une prise ignorée laisse sa place à la suivante.
    a.moi[1].ignore = true;
    expect(sl.paires(a)[1]).toMatchObject({ moi: { espece: 3 }, amis: [{ pokemon: { espece: 12 } }] });
  });
  it("prévient une fois quand le lien d'un Pokémon meurt", () => {
    const a = joueur("a");
    const b = joueur("b");
    sl.noter(a, [p(1, 117), p(2, 124)], [], []);
    sl.noter(b, [p(11, 117), p(12, 124)], [], []);
    passer(b, a, cle);
    expect(sl.aPrevenir(a)).toEqual([]);
    sl.noter(b, [p(11, 117), p(12, 124)], [12], []);
    passer(b, a, cle);
    expect(sl.aPrevenir(a).map((x: any) => x.moi.pid)).toEqual([2]);
    expect(sl.aPrevenir(a)).toEqual([]);
    // Le mien est tombé aussi : plus rien à dire, chez lui non plus.
    sl.noter(a, [p(2, 124)], [2], []);
    passer(a, b, cle);
    expect([...sl.condamnes(a), ...sl.condamnes(b)]).toEqual([]);
  });
  it("relie quatre joueurs : une mort perd les trois autres", () => {
    const tous = ["a", "b", "c", "d"].map(joueur);
    const partager = () => tous.forEach((x) => tous.forEach((y) => x !== y && passer(x, y, cle)));
    tous.forEach((j, i) => sl.noter(j, [p(10 + i, 117), p(20 + i, 124)], [], []));
    partager();
    expect(sl.paires(tous[0])[0].amis.map((x: any) => x.pokemon.espece)).toEqual([11, 12, 13]);
    sl.noter(tous[2], [p(12, 117)], [12], []);
    partager();
    expect(tous.map((j) => sl.condamnes(j).map((x: any) => x.moi.pid))).toEqual([[10], [11], [], [13]]);
    expect(tous.map((j) => sl.aPrevenir(j).length)).toEqual([1, 1, 0, 1]);
    // Une deuxième mort du même lien n'est pas annoncée deux fois.
    sl.noter(tous[3], [p(13, 117)], [13], []);
    partager();
    expect(sl.aPrevenir(tous[0])).toEqual([]);
    // Un cinquième n'entre que si une place se libère.
    const e = joueur("e");
    expect(passer(e, tous[0], cle)).toBe(false);
    expect(passer({ ...tous[2], quitte: true }, tous[0], cle)).toBe(true);
    expect(Object.keys(tous[0].amis)).toEqual(["b", "d"]);
    expect(passer(e, tous[0], cle)).toBe(true);
    // Un ami retiré ne revient pas avec un vieux message, seulement s'il joue encore.
    delete tous[0].amis.e;
    tous[0].retires = ["e"];
    passer(e, tous[0], cle, true);
    expect(tous[0].amis.e).toBeUndefined();
    passer(e, tous[0], cle);
    expect(tous[0].amis.e).toBeDefined();
  });
  it("ignore un message dépassé, livré après le suivant", () => {
    const a = joueur("a");
    const b = joueur("b");
    const lire = () => sl.dechiffrer(cle, sl.chiffrer(cle, sl.message(b, "bb2", false)));
    sl.noter(b, [p(11, 117)], [], []);
    const vieux = lire();
    sl.noter(b, [p(11, 117), p(12, 124)], [], []);
    sl.accueillir(a, lire(), false);
    expect(sl.accueillir(a, vieux, false)).toBe(true);
    expect(a.amis.b.pokemons).toHaveLength(2);
    // Même après son départ, un vieux message ne le ramène pas.
    b.quitte = true;
    sl.accueillir(a, lire(), false);
    sl.accueillir(a, vieux, false);
    expect(a.amis).toEqual({});
  });
  it("reprend un salon à deux d'avant", () => {
    const x = sl.moderniser({ code: "x", moi: [], autre: { joueur: "b", pokemons: [] } });
    expect(x).toEqual({ code: "x", moi: [], amis: { b: { joueur: "b", pokemons: [] } } });
    expect(sl.moderniser({ moi: [] }).amis).toEqual({});
  });
  it("suit une évolution, et retient les morts d'avant le salon", () => {
    const a = joueur("a");
    sl.noter(a, [p(1, 117), p(2, 124)], [], [2]);
    expect(a.moi.map((x: any) => x.mort)).toEqual([false, true]);
    expect(sl.noter(a, [p(1, 117, { espece: 500 })], [], [2])).toBe(true);
    expect(a.moi[0]).toMatchObject({ pid: 1, espece: 500, zone: 117 });
  });
  it("donne le pseudo, les IV et ce que fait l'ami", () => {
    const a = { ...joueur("a"), nom: "AAAA", pseudo: "Léo" };
    // 31 partout sauf 0 en vitesse.
    sl.noter(a, [p(1, 117, { genes: 0x3ff07fff })], [], []);
    const statut = { zone: 124, badges: 2, combat: [661, 0, 3, 1], equipe: [[498, 0, 6, 12, 24]] };
    const lu = sl.dechiffrer(cle, sl.emballer(cle, sl.message(a, "bb2", false, statut)));
    expect(lu.nom).toBe("Léo");
    expect(sl.lireIv(lu.pokemons[0].genes)).toEqual([31, 31, 31, 31, 31, 0]);
    expect(lu.statut).toEqual({
      zone: 124,
      badges: 2,
      combat: { espece: 661, forme: 0, niveau: 3, sauvage: true },
      equipe: [{ espece: 498, forme: 0, niveau: 6, pv: 12, pvMax: 24 }],
    });
    // Un message abîmé ne casse pas l'affichage.
    const tordu = { ...sl.message(a, "bb2", false), nom: "x\u0000".repeat(50), statut: { equipe: [["a"]] } };
    expect(sl.dechiffrer(cle, sl.chiffrer(cle, tordu))).toMatchObject({ nom: "x".repeat(16), statut: null });
  });
  it("retire des IV plutôt que de dépasser la taille du relais", () => {
    const l = joueur("0123456789ab");
    const e = Array.from({ length: 330 }, (_, i) =>
      p(i * 7919, i % 170, { espece: (i * 337) % 1025, genes: (Math.imul(i + 1, 2654435761) >>> 2) >>> 0 }),
    );
    sl.noter(l, e, [], []);
    const texte = sl.emballer(cle, sl.message(l, "bb2", false));
    expect(texte.length).toBeLessThanOrEqual(4096);
    const lu = sl.dechiffrer(cle, texte).pokemons;
    expect(lu).toHaveLength(330);
    expect([lu[0].genes, lu.at(-1).genes]).toEqual([undefined, e.at(-1)!.genes]);
  });
  it("Nuzlocke : un seul par zone, et les perdus restent interdits", () => {
    const a = { ...joueur("a"), nuzlocke: true };
    const b = { ...joueur("b"), nuzlocke: true };
    sl.noter(a, [p(1, 117), p(2, 124), p(3, 124), p(4, 125), p(5, 30001), p(6, 30001)], [4], []);
    sl.noter(b, [p(11, 117)], [11], []);
    passer(b, a, cle);
    passer(a, b, cle);
    expect(Object.fromEntries(sl.interdits(a))).toEqual({ 1: "lien", 3: "zone", 4: "mort" });
    // Celui en trop ne se lie pas, et l'ami ne le voit pas.
    expect(b.amis.a.pokemons.map((x: any) => x.espece)).toEqual([1, 2, 4, 5, 6]);
    a.moi[2].ignore = true;
    expect(sl.interdits(a).has(3)).toBe(false);
    expect(sl.interdits({ ...a, nuzlocke: false }).size).toBe(0);
  });
  it("Nuzlocke : seule la première rencontre compte, sauf pour un cadeau", () => {
    const a = { ...joueur("a"), nuzlocke: true, sauvages: [] };
    const eux = (...l: number[]) => l.map((pid) => ({ pid }));
    // Le starter, puis un sauvage croisé sans Ball : rien n'est joué.
    sl.noter(a, [p(1, 124)], [], []);
    expect(sl.croiser(a, 124, eux(20), false)).toBe(null);
    expect(sl.croiser(a, 124, eux(21), true)).toBe("premier");
    expect(sl.croiser(a, 124, eux(21), true)).toBe(null);
    expect(sl.croiser(a, 124, eux(22), true)).toBe("encore");
    // Le 21 a fui : le 22 est en trop, mais pas un cadeau de la même zone.
    sl.noter(a, [p(22, 124), p(30, 124)], [], []);
    expect(Object.fromEntries(sl.interdits(a))).toEqual({ 22: "zone" });
    a.moi.find((x: any) => x.pid === 22).permis = true;
    expect(sl.interdits(a).size).toBe(0);
    // Ailleurs, la première rencontre est prise.
    expect(sl.croiser(a, 125, eux(40), true)).toBe("premier");
    sl.noter(a, [p(40, 125)], [], []);
    expect(sl.croiser(a, 125, eux(41), true)).toBe("encore");
    expect(sl.interdits(a).size).toBe(0);
  });
  it("réunit les numéros d'une même zone", () => {
    const noms = [
      ["Flocombe", "Flocombe", 79],
      ["Flocombe", "Flocombe", 12],
      ["Route 1", "Route 1", 14],
    ];
    expect([79, 12, 14, 30001].map((z) => suivi.zoneUnique(z, noms))).toEqual([12, 12, 14, 30001]);
    expect(suivi.zoneUnique(3, null)).toBe(3);
  });
});

describe("Relais", () => {
  const { rejoindre } = req("../electron/lib/relais.cjs");
  let messages: any[] = [];
  let ouverts: http.ServerResponse[] = [];
  let refus = 0;
  /** Le peu de ntfy qui sert ici. */
  const serveur = http.createServer(async (demande, rep) => {
    const url = new URL(demande.url!, "http://x");
    if (demande.method === "POST") {
      let corps = "";
      for await (const x of demande) corps += x;
      if (refus-- > 0) return rep.writeHead(429).end();
      const x = { id: "m" + messages.length, time: 1000 + messages.length, event: "message", message: corps };
      messages.push(x);
      for (const o of ouverts) o.write(JSON.stringify(x) + "\n");
      return rep.end(JSON.stringify(x));
    }
    const depuis = url.searchParams.get("since");
    const rang = messages.findIndex((x) => x.id === depuis);
    for (const x of messages.slice(rang + 1)) rep.write(JSON.stringify(x) + "\n");
    if (url.searchParams.get("poll")) return rep.end();
    rep.write(JSON.stringify({ id: "o", time: 1, event: "open" }) + "\n");
    ouverts.push(rep);
  });
  let adresse = "";
  beforeAll(async () => {
    await new Promise<void>((r) => serveur.listen(0, "127.0.0.1", r));
    adresse = `http://127.0.0.1:${(serveur.address() as any).port}`;
  });
  afterAll(() => {
    serveur.closeAllConnections();
    serveur.close();
  });
  const jusqua = async (f: () => boolean) => {
    for (let i = 0; i < 200 && !f(); i++) await new Promise((r) => setTimeout(r, 10));
    expect(f()).toBe(true);
  };
  it("rend ce qui attendait, puis ce qui arrive, et revient après une coupure", async () => {
    messages = [{ id: "m0", time: 1000, event: "message", message: "avant" }];
    const recus: [string, boolean][] = [];
    const etats: boolean[] = [];
    const fil = rejoindre("salon", {
      serveur: adresse,
      delai: 10,
      recevoir: (x: string, ancien: boolean) => recus.push([x, ancien]),
      surEtat: (x: boolean) => etats.push(x),
    });
    try {
      await jusqua(() => ouverts.length === 1);
      refus = 1; // le relais refuse une fois : le message repart
      fil.envoyer("un");
      await jusqua(() => recus.length === 2);
      ouverts.splice(0).forEach((o) => o.destroy());
      messages.push({ id: "m9", time: 2000, event: "message", message: "pendant la coupure" });
      await jusqua(() => recus.length === 3);
      expect(recus).toEqual([
        ["avant", true],
        ["un", false],
        ["pendant la coupure", false],
      ]);
      expect(etats).toEqual([true, false, true]);
    } finally {
      fil.fermer();
    }
  });
});
