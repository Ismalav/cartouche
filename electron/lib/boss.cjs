// Combats qui fixent la limite de niveau d'un Nuzlocke, dans l'ordre de l'histoire.
// Les nombres sont les numéros de dresseur du jeu, repris des étiquettes d'UPR FVX (Gen3Constants à
// Gen7Constants) ;
// sur Game Boy, c'est le début de ces étiquettes : les numéros y changent selon la version.
// « t » + position désigne un Pokémon dominant. Seul le plus haut niveau est lu, après la randomisation.
const arene = (n, nom, ...qui) => ({ lieu: ["Arène {0}", n], nom, qui });
const epreuve = (nom, ...qui) => ({ lieu: ["Épreuve"], nom, qui });
const ile = (nom, ...qui) => ({ lieu: ["Grande épreuve"], nom, qui });
const etape = (lieu, nom, ...qui) => ({ lieu: [lieu], nom, qui });
const ligue = (nom, ...qui) => ({ lieu: ["Ligue"], nom, qui });

const DE_KANTO = [
  arene(1, "Pierre", "GYM1-LEADER"),
  arene(2, "Ondine", "GYM2-LEADER"),
  arene(3, "Major Bob", "GYM3-LEADER"),
  arene(4, "Erika", "GYM4-LEADER"),
  arene(5, "Koga", "GYM5-LEADER"),
  arene(6, "Morgane", "GYM6-LEADER"),
  arene(7, "Auguste", "GYM7-LEADER"),
  arene(8, "Giovanni", "GYM8-LEADER"),
  ligue("Blue", "ELITE", "RIVAL8-"),
];

const DE_JOHTO = [
  arene(1, "Albert", "GYM1-LEADER"),
  arene(2, "Hector", "GYM2-LEADER"),
  arene(3, "Blanche", "GYM3-LEADER"),
  arene(4, "Mortimer", "GYM4-LEADER"),
  arene(5, "Chuck", "GYM5-LEADER"),
  arene(6, "Jasmine", "GYM6-LEADER"),
  arene(7, "Frédo", "GYM7-LEADER"),
  arene(8, "Sandra", "GYM8-LEADER"),
  ligue("Peter", "ELITE", "CHAMPION"),
  {
    lieu: ["Kanto"],
    nom: "Blue",
    qui: [9, 10, 11, 12, 13, 14, 15, 16].map((n) => `GYM${n}-LEADER`),
  },
  { lieu: ["Mont Argenté"], nom: "Red", qui: ["UBER"] },
];

const BOSS = {
  rb: DE_KANTO,
  j: DE_KANTO,
  oa: DE_JOHTO,
  c: DE_JOHTO,
  rs: [
    arene(1, "Roxanne", 0x109),
    arene(2, "Bastien", 0x10a),
    arene(3, "Voltère", 0x10b),
    arene(4, "Adriane", 0x10c),
    arene(5, "Norman", 0x10d),
    arene(6, "Alizée", 0x10e),
    arene(7, "Lévy et Tatia", 0x10f),
    arene(8, "Marc", 0x110),
    ligue("Pierre Rochard", 0x105, 0x106, 0x107, 0x108, 0x14f),
  ],
  e: [
    arene(1, "Roxanne", 0x109),
    arene(2, "Bastien", 0x10a),
    arene(3, "Voltère", 0x10b),
    arene(4, "Adriane", 0x10c),
    arene(5, "Norman", 0x10d),
    arene(6, "Alizée", 0x10e),
    arene(7, "Lévy et Tatia", 0x10f),
    arene(8, "Juan", 0x110),
    ligue("Marc", 0x105, 0x106, 0x107, 0x108, 0x14f),
    { lieu: ["Site Météore"], nom: "Pierre Rochard", qui: [804] },
  ],
  // Marc a repris l'arène de Juan, et Pierre Rochard la Ligue.
  el: [
    arene(1, "Roxanne", 0x109),
    arene(2, "Bastien", 0x10a),
    arene(3, "Voltère", 0x10b),
    arene(4, "Adriane", 0x10c),
    arene(5, "Norman", 0x10d),
    arene(6, "Alizée", 0x10e),
    arene(7, "Lévy et Tatia", 0x10f),
    arene(8, "Marc", 0x14f),
    ligue("Pierre Rochard", 0x105, 0x106, 0x107, 0x108, 804),
    { lieu: ["Site Météore"], nom: "Pierre Rochard", qui: [862] },
  ],
  frlg: [
    arene(1, "Pierre", 0x19e),
    arene(2, "Ondine", 0x19f),
    arene(3, "Major Bob", 0x1a0),
    arene(4, "Erika", 0x1a1),
    arene(5, "Koga", 0x1a2),
    arene(6, "Morgane", 0x1a4),
    arene(7, "Auguste", 0x1a3),
    arene(8, "Giovanni", 0x15e),
    ligue("Blue", 0x19a, 0x19b, 0x19c, 0x19d, 0x1b6, 0x1b7, 0x1b8),
  ],
  // Deux équipes possibles pour chaque membre du Conseil 4, et une par starter pour le rival.
  rr: [
    arene(1, "Pierre", 414),
    arene(2, "Ondine", 415),
    arene(3, "Major Bob", 416),
    arene(4, "Erika", 417),
    arene(5, "Morgane", 420),
    arene(6, "Koga", 418),
    arene(7, "Auguste", 419),
    arene(8, "Sandra", 74),
    ligue("Blue", 77, 78, 80, 81, 83, 84, 86, 87, 438, 439, 440),
  ],
  dp: [
    arene(1, "Pierrick", 0xf6),
    arene(2, "Flo", 0x13b),
    arene(3, "Mélina", 0x13d),
    arene(4, "Lovis", 0x13c),
    arene(5, "Kiméra", 0x13e),
    arene(6, "Charles", 0xfa),
    arene(7, "Gladys", 0x13f),
    arene(8, "Tanguy", 0x140),
    ligue("Cynthia", 0x105, 0x106, 0x107, 0x108, 0x10b),
  ],
  pt: [
    arene(1, "Pierrick", 0xf6),
    arene(2, "Flo", 0x13b),
    arene(3, "Kiméra", 0x13e),
    arene(4, "Mélina", 0x13d),
    arene(5, "Lovis", 0x13c),
    arene(6, "Charles", 0xfa),
    arene(7, "Gladys", 0x13f),
    arene(8, "Tanguy", 0x140),
    ligue("Cynthia", 0x105, 0x106, 0x107, 0x108, 0x10b),
  ],
  hgss: [
    arene(1, "Albert", 0x14),
    arene(2, "Hector", 0x15),
    arene(3, "Blanche", 0x1e),
    arene(4, "Mortimer", 0x1f),
    arene(5, "Chuck", 0x22),
    arene(6, "Jasmine", 0x21),
    arene(7, "Frédo", 0x20),
    arene(8, "Sandra", 0x23),
    ligue("Peter", 0xf5, 0xf7, 0x1a2, 0xf6, 0xf4),
    { lieu: ["Kanto"], nom: "Blue", qui: [0xfd, 0xfe, 0xff, 0x100, 0x101, 0x102, 0x103, 0x105] },
    { lieu: ["Mont Argenté"], nom: "Red", qui: [0x104] },
  ],
  // Les arènes 5 à 7 se font dans n'importe quel ordre : leur champion a une équipe pour chaque rang.
  sg: [
    arene(1, "Albert", 19),
    arene(2, "Hector", 596),
    arene(3, "Blanche", 604),
    arene(4, "Mortimer", 608),
    arene(5, "Chuck, Jasmine ou Frédo", 510, 513, 546),
    arene(6, "Chuck, Jasmine ou Frédo", 442, 651, 578),
    arene(7, "Chuck, Jasmine ou Frédo", 538, 180, 707),
    arene(8, "Sandra", 541),
    ligue("Peter", 736, 383, 379, 381, 249),
    { lieu: ["Kanto"], nom: "Blue", qui: [543, 544, 302, 303, 305, 304, 306, 595] },
    // Red n'y est pas : c'est l'autre héros qui attend, selon celui du joueur.
    { lieu: ["Mont Argenté"], nom: "Gold ou Crystal", qui: [881, 882] },
  ],
  // Ce jeu n'a pas d'arènes : ses propres limites de niveau suivent ces combats. Draco a une équipe par starter.
  wt: [
    etape("Badge Braise", "Red Fatality", 265),
    etape("Tunnel de Munen", "Capitaine McCormick", 889),
    etape("Torii", "Draco", 865, 866, 867),
    etape("Badge Lanterne", "Madame Tsuji", 878),
    etape("Badge Distorsion", "Vesper", 892),
    etape("Laboratoire de Munen", "Draco", 882, 883, 884),
    etape("Village Sennen", "Général Edwards", 885),
    etape("Rue de la Tour", "White Tiger", 235),
    etape("Milieu de la Tour", "Suzaku", 575),
    etape("Badge de la Tour", "Mutrid Alpha", 583),
    etape("Dernier combat", "L'Oni", 660),
  ],
  nb: [
    arene(1, "Rachid, Armando ou Noa", 0x0c, 0x0b, 0x0d),
    arene(2, "Aloé", 0x15),
    arene(3, "Artie", 0x16),
    arene(4, "Inezia", 0x17),
    arene(5, "Bardane", 0x18),
    arene(6, "Carolina", 0x19),
    arene(7, "Zhu", 0x83),
    arene(8, "Watson ou Iris", 0x84, 0x85),
    ligue("Ghetis", 0xe4, 0xe6, 0xe7, 0xe5, 0x24a, 0x24b, 0xe8),
  ],
  nb2: [
    arene(1, "Tcheren", 0x9c),
    arene(2, "Strykna", 0x9d),
    arene(3, "Artie", 0x9a),
    arene(4, "Inezia", 0x99),
    arene(5, "Bardane", 0x9e),
    arene(6, "Carolina", 0x9b),
    arene(7, "Watson", 0x9f),
    arene(8, "Amana", 0xa0),
    ligue("Iris", 0x26, 0x28, 0x29, 0x27, 0x155),
  ],
  xy: [
    arene(1, "Violette", 6),
    arene(2, "Lino", 76),
    arene(3, "Cornélia", 21),
    arene(4, "Amaro", 22),
    arene(5, "Lem", 23),
    arene(6, "Valériane", 24),
    arene(7, "Astera", 25),
    arene(8, "Urup", 26),
    ligue("Dianthéa", 269, 271, 187, 270, 276),
  ],
  oras: [
    arene(1, "Roxanne", 561),
    arene(2, "Bastien", 563),
    arene(3, "Voltère", 567),
    arene(4, "Adriane", 569),
    arene(5, "Norman", 570),
    arene(6, "Alizée", 571),
    arene(7, "Lévy et Tatia", 552),
    arene(8, "Marc", 572),
    ligue("Pierre Rochard", 553, 554, 555, 556, 557),
  ],
  sm: [
    epreuve("Althéo", "t1", "t2"),
    ile("Pectorius", 23),
    epreuve("Néphie", "t3"),
    epreuve("Kiawe", "t4"),
    epreuve("Barbara", "t5"),
    ile("Alyxia", 90),
    epreuve("Chrys", "t6"),
    epreuve("Margie", "t7"),
    ile("Danh", 154),
    ile("Paulie", 155),
    epreuve("Canyon de Poni", "t8"),
    ligue("Euphorbe", 152, 153, 149, 156, 477, 478, 479),
  ],
  usum: [
    epreuve("Althéo", "t1", "t2"),
    ile("Pectorius", 23),
    epreuve("Néphie", "t9"),
    epreuve("Kiawe", "t17"),
    epreuve("Barbara", "t5"),
    ile("Alyxia", 90),
    epreuve("Chrys", "t10"),
    epreuve("Margie", "t7"),
    ile("Danh", 154),
    epreuve("Canyon de Poni", "t8"),
    { lieu: ["Tour"], nom: "Ultra-Necrozma", qui: ["t11", "t12", "t13"] },
    epreuve("Oléa", "t14"),
    ile("Paulie", 497),
    ligue("Tili", 489, 153, 149, 156, 494, 495, 496),
  ],
};

// Boundless Black 2 garde les numéros de Noir 2 pour ses champions, son Conseil 4 et Iris.
BOSS.bb2 = BOSS.nb2;
BOSS.bz = BOSS.nb2;
BOSS.rp = BOSS.pt;
BOSS.ie = BOSS.e;

/**
 * Les combats sans badge : le Maître d'abord, puis le boss caché s'il y en a un. Plusieurs numéros : le
 * dresseur a plusieurs équipes, selon le starter, la version ou la difficulté.
 */
const FINALES = {
  rb: [["RIVAL8-"]],
  j: [["RIVAL8-"]],
  oa: [["CHAMPION"], ["UBER"]],
  c: [["CHAMPION"], ["UBER"]],
  rs: [[0x14f]],
  e: [[0x14f], [804]],
  el: [[804], [862]],
  frlg: [[0x1b6, 0x1b7, 0x1b8]],
  rr: [[438, 439, 440]],
  dp: [[0x10b]],
  pt: [[0x10b]],
  hgss: [[0xf4], [0x104]],
  sg: [[249], [881, 882]],
  wt: [[660]],
  nb: [[0xe8]],
  nb2: [[0x155, 0x308, 0x218, 0x30d]],
  xy: [[276]],
  oras: [[557]],
  sm: [[477, 478, 479]],
  usum: [[494, 495, 496]],
};
FINALES.bb2 = FINALES.nb2;
FINALES.bz = FINALES.nb2;
FINALES.rp = FINALES.pt;
FINALES.ie = FINALES.e;
const demandeFinales = (famille) => FINALES[famille].map((l) => l.join("+")).join(";");

const demande = (famille) => BOSS[famille].map((b) => b.qui.join("+")).join(";");

/** La limite ne redescend jamais, même si le combat suivant est plus facile. */
function limites(niveaux) {
  let m = 0;
  return niveaux.map((n) => (m = Math.min(100, Math.max(m, n))));
}

module.exports = { BOSS, FINALES, demande, demandeFinales, limites };
