// Favoris d'IronMon : le starter se prend au hasard, sauf si l'un d'eux est proposé. Utilisé aussi par
// la page.
// Sources : gist valiant-code (« Favorites Clause », « No Legendaries », « No Uber Strong Mons », «
// Favorite Limits ») et gist UTDZac pour chaque jeu.
const { generation } = require("./familles.cjs");
const NIVEAUX = ["standard", "ultimate", "kaizo", "survie"];
const six = (famille) => generation(famille) === 6;
/** Trois favoris jusqu'à la génération 3, puis un de plus par génération. */
const combien = generation;
const MAX = 7;
/** Plus haut total autorisé à partir de Kaizo, selon le jeu. */
const plafond = (famille) => ({ 6: 600, 7: 655 })[generation(famille)] ?? 598;

/** Starters d'origine : ils disent quelle place prendre, sans nommer celui qui s'y trouve vraiment. */
const ORIGINE = {
  rb: [1, 4, 7],
  j: [25],
  oa: [152, 155, 158],
  c: [152, 155, 158],
  rs: [252, 255, 258],
  e: [252, 255, 258],
  el: [252, 255, 258],
  ie: [1, 4, 7],
  sg: [152, 155, 158],
  wt: [443, 610, 996],
  frlg: [1, 4, 7],
  rr: [1, 4, 7],
  dp: [387, 390, 393],
  pt: [387, 390, 393],
  rp: [387, 390, 393],
  hgss: [152, 155, 158],
  nb: [495, 498, 501],
  nb2: [495, 498, 501],
  bb2: [495, 498, 501],
  bz: [495, 498, 501],
  xy: [650, 653, 656],
  oras: [252, 255, 258],
  sm: [722, 725, 728],
  usum: [722, 725, 728],
};

/** Pourquoi un favori ne compte pas dans ce jeu et à ce niveau, ou null s'il compte. */
function refus(famille, niveau, rang, { total, legendaire }) {
  const rangNiveau = NIVEAUX.indexOf(niveau);
  if (rang >= combien(famille)) return "En trop pour ce jeu";
  if (rangNiveau >= 3 && legendaire) return "Pas de légendaire en Survival";
  if (rangNiveau >= 3 && total >= 580) return "Trop fort pour Survival";
  if (rangNiveau >= 2 && (total > plafond(famille) || (legendaire && !six(famille) && total >= 600)))
    return "Trop fort pour Kaizo";
  return null;
}

/**
 * Interdit même au hasard. En génération 6, Kaizo et Survival acceptent les légendaires sous le plafond.
 */
const interdit = (famille, niveau, { total, legendaire }) => {
  const k = NIVEAUX.indexOf(niveau) >= 2;
  return (legendaire && !(k && six(famille))) || (k && total > plafond(famille));
};

const espece = (especes, cle) => {
  const e = especes[cle] ?? especes[String(cle).split("-")[0]];
  return { total: e ? e.s.reduce((a, b) => a + b, 0) : 0, legendaire: !!e?.l };
};

/** Numéros valables, sans doublon, un seul légendaire. */
function valider(liste, especes) {
  const gardes = [];
  let legendaire = false;
  for (const numero of Array.isArray(liste) ? liste : []) {
    const fiche = Number.isInteger(numero) && especes[numero];
    if (!fiche || gardes.includes(numero) || gardes.length === MAX) continue;
    if (fiche.l) {
      if (legendaire) continue;
      legendaire = true;
    }
    gardes.push(numero);
  }
  return gardes;
}

/** Hasard fixé par l'identifiant de la run : le même conseil tout au long de la partie. */
const des = (graine) => {
  let melange = 2166136261;
  for (let i = 0; i < graine.length; i++) melange = Math.imul(melange ^ graine.charCodeAt(i), 16777619);
  melange ^= melange >>> 15;
  melange = Math.imul(melange, 2246822507);
  return (melange ^ (melange >>> 13)) >>> 0;
};

/**
 * Ce que les règles disent de faire devant les trois starters. Ne nomme un Pokémon que si c'est un
 * favori.
 */
function tirage({ id, famille, niveau, starters, especes, favoris }) {
  if (!NIVEAUX.includes(niveau) || starters?.length !== 3) return null;
  const proposes = starters.map((cle, place) => {
    const trouve = espece(especes, cle);
    const num = Number(String(cle).split("-")[0]);
    const rang = favoris.indexOf(num);
    const favori = rang >= 0 && !refus(famille, niveau, rang, trouve);
    return { place, num, favori, interdit: !favori && interdit(famille, niveau, trouve) };
  });
  const permis = proposes.filter((x) => !x.interdit);
  const choix = permis.length ? permis : proposes;
  return {
    favoris: proposes.filter((x) => x.favori).map(({ place, num }) => ({ place, num })),
    hasard: choix[des(id) % choix.length].place,
    origine: ORIGINE[famille],
  };
}

module.exports = { MAX, ORIGINE, combien, plafond, refus, valider, tirage };
