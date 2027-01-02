const lien = require("../lien.cjs");
const { puisPousser } = require("./envoi.cjs");

module.exports = puisPousser({
  creerSalon: () => lien.creer(),
  rejoindreSalon: (code) => lien.rejoindre(code),
  quitterSalon: () => lien.quitter(),
  retirerAmi: (joueur) => lien.retirer(joueur),
  nommerDresseur: (nom) => lien.nommer(nom),
  reglerNuzlocke: (oui) => lien.reglerNuzlocke(oui),
  corrigerLien: (pid, quoi, oui) => lien.corriger(pid, quoi, oui),
});
