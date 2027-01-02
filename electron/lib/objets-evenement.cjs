// Les objets distribués autrefois par Nintendo : ce que chacun permet d'attraper, et où l'utiliser.
// L'outil de la banque (Declencheurs.cs) sait les mettre dans le sac.
const { famille } = require("./rom.cjs");

const PORT_NENUCRIQUE = "au port de Nénucrique, après la Ligue";
const PORT_CARMIN = "au port de Carmin sur Mer, avec le Tri-Passe";

const NOMS = {
  151: "Mew",
  249: "Lugia",
  250: "Ho-Oh",
  380: "Latias",
  381: "Latios",
  386: "Deoxys",
  479: "Motisma",
  491: "Darkrai",
  492: "Shaymin",
  493: "Arceus",
  494: "Victini",
};

const NOMS_DES_OBJETS = {
  275: "Passe Éon",
  370: "Ticketmystik",
  371: "Ticketaurora",
  376: "Vieillecarte",
  452: "Lettre Chen",
  454: "Carte Membre",
  455: "Flûte Azur",
  467: "Clé Secrète",
  536: "Mystécristal",
  574: "Passe Liberté",
  726: "Passe Éon",
};

/** Par famille de jeux, puis par numéro d'objet : [Pokémon, lieu]. Certains changent selon la version. */
const OBJETS = {
  rs: { 275: [{ rubis: [380], saphir: [381] }, PORT_NENUCRIQUE] },
  e: {
    275: [[380, 381], PORT_NENUCRIQUE],
    376: [[151], PORT_NENUCRIQUE],
    371: [[386], PORT_NENUCRIQUE],
    370: [[249, 250], PORT_NENUCRIQUE],
  },
  frlg: { 371: [[386], PORT_CARMIN], 370: [[249, 250], PORT_CARMIN] },
  dp: {
    454: [[491], "dans l'auberge de Joliberges, après la Ligue"],
    452: [[492], "sur la Route 224, après la Ligue"],
    455: [[493], "aux Colonnes Lances, après la Ligue"],
  },
  pt: { 467: [[479], "dans l'immeuble Galaxie de Vestigion"] },
  hgss: { 536: [{ heartgold: [381], soulsilver: [380] }, "au musée d'Argenta"] },
  nb: { 574: [[494], "au port de Volucité"] },
  oras: { 726: [{ "rubis-omega": [380], "saphir-alpha": [381] }, "chez Norman, à Clémenti-Ville"] },
};
Object.assign(OBJETS.pt, OBJETS.dp);

/** Ce que l'objet ouvre dans ce jeu, ou null s'il n'y est pas. */
function decrire(jeu, numero) {
  const trouve = OBJETS[famille(jeu)]?.[numero];
  if (!trouve) return null;
  const [especes, lieu] = trouve;
  const siens = Array.isArray(especes) ? especes : especes[jeu];
  return { pokemon: siens.map((espece) => ({ espece, nom: NOMS[espece] })), lieu };
}

const lister = (jeu) =>
  Object.keys(OBJETS[famille(jeu)] ?? {}).map((cle) => {
    const numero = Number(cle);
    return { numero, nom: NOMS_DES_OBJETS[numero], ...decrire(jeu, numero) };
  });

module.exports = { OBJETS, decrire, lister };
