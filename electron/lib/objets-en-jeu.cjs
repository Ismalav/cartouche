// Met un objet d'événement dans le sac du jeu qui tourne, avec le signe caché que le jeu attend.
// Places comptées depuis le début de la sauvegarde, sauf dans Rubis Oméga et Saphir Alpha : là, ce sont
// des adresses. Relevées en comparant des sauvegardes avant et après l'outil de la banque.
const { Souci } = require("./util.cjs");

const VICTINI = 0x0132b536;
const PASSE_EON = 0x225d73c2;

const drapeau = (ou, masque) => [[ou, (valeur) => valeur | masque]];
const nombre = (ou, voulu) => [[ou, () => voulu]];
const double = (ou, voulu) => [
  [ou, (_, identifiant) => voulu(identifiant) & 0xffff],
  [ou + 2, (_, identifiant) => voulu(identifiant) >>> 16],
];

/** « poche » : début et nombre de cases des objets rares. « signes » : ce que chaque objet change ailleurs. */
const PLACES = {
  rs: { poche: [0x5b0, 20], signes: { 275: drapeau(0x132a, 8) } },
  e: {
    poche: [0x5d8, 30],
    signes: {
      275: drapeau(0x1386, 8),
      376: drapeau(0x138a, 0x40),
      371: drapeau(0x138a, 0x20),
      370: drapeau(0x138c, 1),
    },
  },
  frlg: { poche: [0x3b8, 30], signes: { 371: drapeau(0xfe8, 0x800), 370: drapeau(0xfe8, 0x400) } },
  dp: {
    poche: [0x8b8, 37],
    signes: { 454: nombre(0xe22, 0x1209), 452: nombre(0xe24, 0x1112), 455: nombre(0xe26, 0x1123) },
  },
  pt: {
    poche: [0x8c4, 40],
    signes: {
      454: nombre(0xe32, 0x1209),
      // Fait aussi venir Viviane sur la Route 224, une seule fois.
      452: [...nombre(0xe34, 0x1112), [0xe5a, (valeur) => valeur || 1]],
      455: nombre(0xe36, 0x1123),
      467: nombre(0xe38, 0x1103),
    },
  },
  hgss: { poche: [0x8d8, 38], signes: { 536: nombre(0xe6a, 0x06f2) } },
  nb: {
    poche: [0x188d8, 19],
    identifiant: 0x19414,
    signes: { 574: double(0x212bc, (identifiant) => (VICTINI ^ identifiant) >>> 0) },
  },
  oras: { poche: [0x8c6b2c0, 47], signes: { 726: double(0x8c98c40, () => PASSE_EON) } },
};

const OBJETS_CONNUS = 1000;
const CASE = 4;

const deux = (valeur) => {
  const octets = Buffer.alloc(2);
  octets.writeUInt16LE(valeur);
  return octets;
};

/** Le rang de l'objet, sinon celui de la première case vide. */
function trouverCase(poche, nombreDeCases, objet) {
  const cases = Array.from({ length: nombreDeCases }, (_, rang) => poche.readUInt16LE(rang * CASE));
  if (cases.some((id) => id >= OBJETS_CONNUS)) throw new Souci("Charge d'abord ta partie.");
  const rang = cases.includes(objet) ? cases.indexOf(objet) : cases.indexOf(0);
  if (rang < 0) throw new Souci("Il n'y a plus de place dans le sac.");
  return rang;
}

/** « sauvegarde » : { lire, ecrire, cle }, la sauvegarde telle que le jeu la garde en mémoire. */
async function donner(sauvegarde, famille, objet) {
  if (!sauvegarde) throw new Souci("Charge d'abord ta partie.");
  const { lire, ecrire, cle = 0 } = sauvegarde;
  const { poche, identifiant, signes } = PLACES[famille];
  const [debut, nombreDeCases] = poche;
  const rang = trouverCase(await lire(debut, nombreDeCases * CASE), nombreDeCases, objet);
  const dresseur = identifiant ? (await lire(identifiant, 4)).readUInt32LE() : 0;
  for (const [ou, changer] of signes[objet])
    await ecrire(ou, deux(changer((await lire(ou, 2)).readUInt16LE(), dresseur)));
  const place = debut + rang * CASE;
  await ecrire(place, deux(objet));
  await ecrire(place + 2, deux(1 ^ cle));
  if ((await lire(place, 2)).readUInt16LE() !== objet) throw new Souci("L'objet n'a pas pu être ajouté.");
}

module.exports = { PLACES, donner };
