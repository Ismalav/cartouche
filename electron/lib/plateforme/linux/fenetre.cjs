// Les noms communs aux trois systèmes, posés sur les fenêtres de Linux (lib/linux/premier-plan.cjs).
const x11 = require("../../linux/premier-plan.cjs");

const F1 = 0xffbe;

module.exports = {
  basEnfonce: x11.basEnfonce,
  aBordure: x11.aBordure,
  hauteurAuDessus: x11.hauteurAuDessus,
  toutes: x11.toutes,
  titre: x11.titre,
  presser: x11.presser,
  avecMaj: x11.avecMaj,
  versSysteme: x11.versWindows,
  numeroQt: (code) => code,
  toucheQt: (code) => code,
  reservee: x11.reservee,
  tenir: x11.tenir,
  fermerFenetre: x11.fermerFenetre,
  F: (n) => (n > 12 ? x11.reservee(n)[0] : x11.codeDe(F1 + n - 1)),
  pid: x11.pid,
  principale: x11.principale,
  touche: x11.touche,
  fermer: x11.fermer,
};
