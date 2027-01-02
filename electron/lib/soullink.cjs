// Soul Link : deux à quatre joueurs, chacun sa partie. Les premiers Pokémon attrapés par chacun dans une
// même zone sont liés. Quand l'un tombe, les autres sont perdus aussi.
// Ici, seulement les règles et le chiffrement : la liaison est dans relais.cjs.
const crypto = require("crypto");
const zlib = require("zlib");
const { Souci } = require("./util.cjs");

/* ---- Le code du salon ---- */

/** Sans les signes qui se confondent (0 et O, 1, I et L). */
const SIGNES = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const LONGUEUR = 12;
/** Joueurs dans un salon, moi compris. */
const JOUEURS = 4;
const DESORDRE = 10 * 60000;

const presenter = (code) => code.match(/.{4}/g).join("-");

const nouveauCode = () =>
  presenter(Array.from({ length: LONGUEUR }, () => SIGNES[crypto.randomInt(SIGNES.length)]).join(""));

/** Accepte les minuscules, les espaces et les tirets oubliés. */
function lireCode(saisi) {
  const code = String(saisi).toUpperCase().replace(/[\s-]/g, "");
  if (code.length !== LONGUEUR || [...code].some((x) => !SIGNES.includes(x)))
    throw new Souci("Ce code de salon n'est pas valide. Il a 12 lettres ou chiffres.");
  return presenter(code);
}

/* ---- Les messages ---- Le relais ne voit ni le code, ni le contenu : les deux viennent du code. */

function salon(code) {
  const secret = crypto.scryptSync(code, "cartouche-soul-link-1", 64);
  return { sujet: "cartouche-" + secret.subarray(32, 48).toString("hex"), cle: secret.subarray(0, 32) };
}

function chiffrer(cle, valeur) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", cle, iv);
  const corps = Buffer.concat([c.update(zlib.deflateRawSync(JSON.stringify(valeur))), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), corps]).toString("base64");
}

const entier = (x, max) => Number.isInteger(x) && x >= 0 && x <= max;

/** Un nom reçu ou tapé : court, et sans caractère invisible. */
const nettoyer = (nom) =>
  String(nom ?? "")
    .replace(/\p{C}/gu, "")
    .trim()
    .slice(0, 16);

/** Les six IV, rangés par le jeu dans un seul nombre : PV, attaque, défense, att. spé., déf. spé., vitesse. */
const lireIv = (genes) => [0, 5, 10, 20, 25, 15].map((x) => (genes >>> x) & 31);

/**
 * Ce que fait l'ami : { zone, badges, combat: { espece, forme, niveau, sauvage } ou null, equipe }.
 * null s'il n'est pas en jeu, ou si ce n'est pas lisible.
 */
function lireStatut(x) {
  if (!Array.isArray(x?.equipe) || x.equipe.length > 6) return null;
  const nombres = (l, n) =>
    Array.isArray(l) && l.length >= n && l.slice(0, n).every((v) => entier(v, 0xffff));
  if (!x.equipe.every((p) => nombres(p, 5)) || (x.combat && !nombres(x.combat, 4))) return null;
  return {
    zone: entier(x.zone, 0xffff) ? x.zone : 0,
    badges: entier(x.badges, 16) ? x.badges : null,
    combat: x.combat
      ? { espece: x.combat[0], forme: x.combat[1], niveau: x.combat[2], sauvage: !!x.combat[3] }
      : null,
    equipe: x.equipe.map(([espece, forme, niveau, pv, pvMax]) => ({ espece, forme, niveau, pv, pvMax })),
  };
}

/** Le message de l'ami, ou null s'il n'est pas lisible. */
function dechiffrer(cle, texte) {
  try {
    const octets = Buffer.from(texte, "base64");
    const d = crypto.createDecipheriv("aes-256-gcm", cle, octets.subarray(0, 12), { authTagLength: 16 });
    d.setAuthTag(octets.subarray(12, 28));
    const clair = Buffer.concat([d.update(octets.subarray(28)), d.final()]);
    const x = JSON.parse(zlib.inflateRawSync(clair, { maxOutputLength: 1 << 20 }).toString());
    const bon =
      typeof x.joueur === "string" &&
      typeof x.jeu === "string" &&
      Array.isArray(x.pokemons) &&
      x.pokemons.every(
        (p) => Array.isArray(p) && entier(p[0], 0xffff) && entier(p[1], 0xffff) && entier(p[2], 255),
      );
    if (!bon) return null;
    return {
      joueur: x.joueur,
      jeu: x.jeu,
      bonjour: !!x.bonjour,
      parti: !!x.parti,
      numero: Number.isSafeInteger(x.numero) ? x.numero : 0,
      nom: nettoyer(x.nom),
      statut: lireStatut(x.statut),
      pokemons: x.pokemons.map(([zone, espece, forme, mort, offert, genes]) => ({
        zone,
        espece,
        forme,
        mort: !!mort,
        ...(offert ? { offert: true } : {}),
        ...(entier(genes, 0x3fffffff) ? { genes } : {}),
      })),
    };
  } catch {
    return null;
  }
}

/** À partir de là, ce n'est plus un lieu : œuf, échange, rencontre spéciale. */
const SANS_LIEU = 30000;
const SAUVAGES = 3000;

/** Capturé à l'état sauvage : un Pokémon offert ne prend pas la place d'une capture. */
const capture = (p) => !p.ignore && !p.offert && p.zone > 0 && p.zone < SANS_LIEU;

/**
 * Note un combat sauvage. « compte » : le joueur peut capturer. Rend « premier » pour la rencontre qui
 * vaut pour la zone, « encore » pour les suivantes, ou null si ce combat est déjà noté ou ne compte pas.
 */
function croiser(lien, zone, eux, compte) {
  const pids = eux.map((x) => x.pid);
  const vus = (lien.sauvages ??= []);
  if (pids.every((x) => vus.includes(x))) return null;
  vus.push(...pids.filter((x) => !vus.includes(x)));
  // Un Pokémon capturé équipe pleine part au PC : il peut n'arriver dans l'équipe que bien plus tard.
  if (vus.length > SAUVAGES) vus.splice(0, vus.length - SAUVAGES);
  if (!compte || !zone) return null;
  const rencontres = (lien.rencontres ??= {});
  if (rencontres[zone] || lien.moi.some((p) => capture(p) && p.zone === zone)) return "encore";
  rencontres[zone] = pids;
  return "premier";
}

/** Nuzlocke : mes captures en trop. Seule la première rencontre d'une zone compte, prise ou ratée. */
function enTrop(lien) {
  if (!lien.nuzlocke) return [];
  const zones = new Set();
  return lien.moi.filter((p) => {
    if (!capture(p)) return false;
    if (p.permis) {
      zones.add(p.zone);
      return false;
    }
    const premiere = lien.rencontres?.[p.zone];
    if (premiere && !premiere.includes(p.pid)) return true;
    if (zones.has(p.zone)) return true;
    zones.add(p.zone);
    return false;
  });
}

/** Mes Pokémon qui comptent pour les liens. */
function comptes(lien) {
  const trop = enTrop(lien);
  return lien.moi.filter((p) => !p.ignore && !trop.includes(p));
}

/** L'heure du dernier message : chacun porte un numéro plus grand que le précédent. */
let dernierNumero = 0;

const message = (lien, jeu, bonjour, statut = null) => ({
  joueur: lien.joueur,
  numero: (dernierNumero = Math.max(Date.now(), dernierNumero + 1)),
  jeu,
  bonjour,
  // Il quitte le salon pour de bon : sa place se libère.
  ...(lien.quitte ? { parti: true } : {}),
  nom: lien.pseudo || lien.nom || "",
  statut,
  pokemons: comptes(lien).map((p) => [
    p.zone,
    p.espece,
    p.forme,
    p.mort ? 1 : 0,
    p.offert ? 1 : 0,
    p.genes ?? -1,
  ]),
});

/** Le relais refuse un message trop long : dans une très longue partie, les IV des plus anciens restent ici. */
const TAILLE_MAX = 4096;
function emballer(cle, contenu) {
  for (let sans = 0; ; sans += 20) {
    const pokemons = contenu.pokemons.map((p, i) => (i < sans ? p.slice(0, 5) : p));
    const texte = chiffrer(cle, { ...contenu, pokemons });
    if (texte.length <= TAILLE_MAX || sans >= pokemons.length) return texte;
  }
}

/* ---- Les règles ---- */

/**
 * Note les Pokémon de l'équipe pas encore connus, les évolutions et les morts. « morts » : ceux qui
 * viennent de tomber ; « deja » : ceux tombés plus tôt dans la run. Rend vrai si quelque chose a changé.
 */
function noter(lien, equipe, morts, deja, zoneDe = (p) => p.zone) {
  let change = false;
  for (const p of equipe) {
    if (p.oeuf) continue;
    let connu = lien.moi.find((x) => x.pid === p.pid);
    if (!connu) {
      connu = { pid: p.pid, zone: zoneDe(p) ?? 0, mort: deja.includes(p.pid) };
      // Sans liste des sauvages, la partie avait commencé avant : on ne sait pas d'où il vient.
      if (lien.sauvages && !lien.sauvages.includes(p.pid)) connu.offert = true;
      lien.moi.push(connu);
      change = true;
    }
    if (connu.genes === undefined && p.genes !== undefined) {
      connu.genes = p.genes;
      change = true;
    }
    if (connu.espece !== p.espece || connu.forme !== p.forme) {
      Object.assign(connu, { espece: p.espece, forme: p.forme });
      change = true;
    }
    if (!connu.mort && morts.includes(p.pid)) {
      connu.mort = true;
      change = true;
    }
  }
  return change;
}

/** Les liens : dans chaque zone, le premier avec le premier, le deuxième avec le deuxième. */
function paires(lien) {
  const joueurs = Object.keys(lien.amis);
  const zones = new Map();
  const ranger = (camp, liste) => {
    // Les captures d'abord : un cadeau reçu dans la même zone ne décale pas les liens.
    for (const p of [...liste].sort((a, b) => !!a.offert - !!b.offert)) {
      if (!zones.has(p.zone)) zones.set(p.zone, new Map());
      const camps = zones.get(p.zone);
      camps.set(camp, [...(camps.get(camp) ?? []), p]);
    }
  };
  ranger("moi", comptes(lien));
  for (const j of joueurs) ranger(j, lien.amis[j].pokemons);
  return [...zones].flatMap(([zone, camps]) =>
    Array.from({ length: Math.max(...[...camps.values()].map((l) => l.length)) }, (_, i) => ({
      zone,
      moi: camps.get("moi")?.[i] ?? null,
      amis: joueurs.map((joueur) => ({ joueur, pokemon: camps.get(joueur)?.[i] ?? null })),
    })),
  );
}

/** Mes Pokémon encore debout dont le lien est mort. */
const condamnes = (lien) =>
  paires(lien).filter((x) => x.moi && !x.moi.mort && x.amis.some((a) => a.pokemon?.mort));

/**
 * Les règles Nuzlocke, tant que le joueur n'a rien choisi. Une run déjà commencée garde celles qu'elle
 * avait. « prereglage » : l'ancien nom du préréglage.
 */
const nuzlockeDOffice = (run, enSalon) =>
  enSalon || (!run.temps && /nuzlocke/i.test(run.nomPrereglage ?? run.prereglage ?? ""));

/** Les Pokémon attrapés avant que les zones soient suivies : la règle des zones ne les bloque pas. */
function accepterPresents(lien) {
  for (const p of lien.moi) p.permis = true;
}

/** Nuzlocke : les Pokémon à ne plus utiliser, et pourquoi (« zone », « mort » ou « lien »). */
function interdits(lien) {
  if (!lien.nuzlocke) return new Map();
  return new Map([
    ...enTrop(lien).map((p) => [p.pid, "zone"]),
    ...condamnes(lien).map((x) => [x.moi.pid, "lien"]),
    ...lien.moi.filter((p) => p.mort && !p.ignore).map((p) => [p.pid, "mort"]),
  ]);
}

/** Ceux dont le joueur n'est pas encore prévenu. Une mort annulée pourra être annoncée de nouveau. */
function aPrevenir(lien) {
  const liste = condamnes(lien);
  const nouveaux = liste.filter((x) => !lien.prevenus.includes(x.moi.pid));
  lien.prevenus = liste.map((x) => x.moi.pid);
  return nouveaux;
}

/**
 * Range ce qu'un ami vient de dire. « ancien » : le message attendait au relais. Rend faux s'il n'y a plus
 * de place pour lui.
 */
function accueillir(lien, recu, ancien) {
  const { joueur, parti, numero, bonjour: _, ...x } = recu;
  // Le relais peut livrer deux messages proches dans le désordre. Un grand écart, lui, vient d'une horloge
  // remise à l'heure.
  const numeros = (lien.numeros ??= {});
  const retard = (numeros[joueur] ?? 0) - numero;
  if (retard > 0 && retard < DESORDRE) return true;
  numeros[joueur] = numero;
  if (parti) {
    delete lien.amis[joueur];
    return true;
  }
  if (!lien.amis[joueur]) {
    // Retiré par le joueur : ses vieux messages ne le ramènent pas, un nouveau si.
    if (ancien && lien.retires?.includes(joueur)) return true;
    if (Object.keys(lien.amis).length >= JOUEURS - 1) return false;
    lien.retires = lien.retires?.filter((y) => y !== joueur);
  }
  lien.amis[joueur] = { ...x, nom: x.nom || lien.amis[joueur]?.nom || "", vu: Date.now() };
  return true;
}

/** Les salons d'avant n'avaient qu'un ami. */
function moderniser({ autre, ...lien }) {
  return { ...lien, amis: lien.amis ?? (autre ? { [autre.joueur]: autre } : {}) };
}

module.exports = {
  JOUEURS,
  accueillir,
  moderniser,
  nouveauCode,
  lireCode,
  salon,
  chiffrer,
  dechiffrer,
  message,
  emballer,
  lireIv,
  nettoyer,
  noter,
  croiser,
  paires,
  condamnes,
  nuzlockeDOffice,
  accepterPresents,
  interdits,
  aPrevenir,
};
