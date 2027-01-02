// Les jeux du joueur et le dossier où il les range.
const path = require("path");
const chemins = require("../lib/chemins.cjs");
const rom = require("../lib/rom.cjs");
const { lire, Souci } = require("../lib/util.cjs");

const jeux = () => lire(chemins.jeux, []);

/** Sans les jeux libres, dont Cartouche ne sait pas lire le contenu. */
const jeuxConnus = () => jeux().filter((x) => !rom.estLibre(x.cle));

const jeu = (cle) => {
  const trouve = jeux().find((x) => x.cle === cle);
  if (!trouve) throw new Souci("Ce jeu n'est pas dans ta liste.");
  return trouve;
};

/** Les consoles qui ont au moins un jeu : elles seules ont besoin de leur émulateur. */
function consolesUtiles() {
  const l = [...new Set(jeux().map((j) => rom.consoleDe(j.cle)))];
  return l.length ? l : ["3ds"];
}

/**
 * Le dossier de jeux choisi, les jeux des autres consoles qui s'y trouvent, ceux que le joueur a retirés
 * de sa liste, et les empreintes des ROM en double déjà vérifiées.
 */
const fDossier = path.join(chemins.base, "dossier.json");
const leDossier = () => ({ chemin: null, autres: [], retires: [], doubles: [], ...lire(fDossier, {}) });

module.exports = { jeux, jeuxConnus, jeu, consolesUtiles, fDossier, leDossier };
