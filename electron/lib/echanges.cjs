// Les échanges en ligne dont il faut se souvenir. Si la liaison coupe au dernier moment, l'échange reste
// en attente, et les deux Cartouche se mettent d'accord en se retrouvant.
const path = require("path");
const chemins = require("./chemins.cjs");
const { lire, ecrire } = require("./util.cjs");

const fichier = path.join(chemins.base, "echanges.json");
const GARDES = 200;

/** « donnes » : les Pokémon partis chez un autre joueur, reconnus à leur numéro. */
const registre = () => ({ attente: [], conclus: [], refuses: [], donnes: [], ...lire(fichier, {}) });
const modifier = (changer) => {
  const avant = registre();
  ecrire(fichier, { ...avant, ...changer(avant) });
};
const ajouter = (liste, valeur) => [...liste.filter((autre) => autre !== valeur), valeur].slice(-GARDES);
const sansLui = (liste, id) => liste.filter((echange) => echange.id !== id);

const enAttente = (ami, id) => registre().attente.find((echange) => echange.ami === ami && echange.id === id);
const attendus = (ami) =>
  registre()
    .attente.filter((echange) => echange.ami === ami)
    .map(({ id }) => id);

/** L'échange qui retient ce Pokémon : il est peut-être déjà chez l'autre joueur. */
const retenu = (octets) => registre().attente.find(({ donne }) => donne === octets) ?? null;

const attendre = (echange) =>
  modifier(({ attente }) => ({ attente: [...sansLui(attente, echange.id), echange] }));

const noterConclu = ({ id, cleDonnee, cleRecue }) =>
  modifier(({ attente, conclus, donnes }) => ({
    attente: sansLui(attente, id),
    conclus: ajouter(conclus, id),
    donnes: ajouter(donnes, cleDonnee).filter((cle) => cle && cle !== cleRecue),
  }));

/** Une fois l'autre joueur prévenu que l'échange n'a pas eu lieu, il ne doit plus jamais avoir lieu. */
const noterRefuse = (id) =>
  modifier(({ attente, refuses }) => ({ attente: sansLui(attente, id), refuses: ajouter(refuses, id) }));

const oublierAmi = (ami) =>
  modifier(({ attente }) => ({ attente: attente.filter((echange) => echange.ami !== ami) }));

module.exports = {
  enAttente,
  attendus,
  retenu,
  attendre,
  noterConclu,
  noterRefuse,
  oublierAmi,
  estConclu: (id) => registre().conclus.includes(id),
  estRefuse: (id) => registre().refuses.includes(id),
  estDonne: (cle) => registre().donnes.includes(cle),
};
