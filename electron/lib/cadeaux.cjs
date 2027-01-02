// Les Pokémon offerts avec certaines mises à jour, en hommage aux distributions d'autrefois. Chacun est
// fabriqué par scripts/cadeau et rangé dans cadeaux.json, le plus récent en tête.
const { plusRecent } = require("./maj.cjs");

/** « cle » distingue les cadeaux d'une même version. Un cadeau seul garde sa version pour clé. */
const CADEAUX = require("./cadeaux.json").map((cadeau) => ({ cle: cadeau.version, ...cadeau }));

/**
 * La personnalité du Pokémon et le numéro complet de son dresseur : deux nombres qu'il garde toute sa
 * vie, même en changeant de génération, et qu'aucune capture ne peut redonner ensemble.
 */
function identite(octets, generation) {
  const lus = Buffer.from(octets, "base64");
  const dresseur = generation === 3 ? 4 : 12;
  return lus.toString("hex", 0, 4) + lus.toString("hex", dresseur, dresseur + 4);
}

const IDENTITES = new Map(CADEAUX.map((cadeau) => [identite(cadeau.octets.fr, cadeau.generation), cadeau]));

/** Le cadeau dont il s'agit, d'où que vienne le Pokémon, ou undefined. */
const reconnaitre = ({ octets, generation }) => IDENTITES.get(identite(octets, generation));

/**
 * Ceux que le joueur peut avoir. « suivis » : clé → « laisse » ou « pris ». Qui saute une version
 * garde ses cadeaux ; qui découvre l'appli ne reçoit que ceux de la dernière.
 */
function accessibles(suivis, derniereLue, actuelle) {
  const sortis = CADEAUX.filter(({ version }) => !plusRecent(version, actuelle));
  const estNouveau = (cadeau) =>
    derniereLue ? plusRecent(cadeau.version, derniereLue) : cadeau.version === sortis[0].version;
  return sortis
    .filter((cadeau) => suivis[cadeau.cle] || estNouveau(cadeau))
    .map((cadeau) => ({ ...cadeau, pris: suivis[cadeau.cle] === "pris" }));
}

module.exports = { reconnaitre, accessibles };
