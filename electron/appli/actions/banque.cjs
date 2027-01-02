const cris = require("../../lib/cris/index.cjs");
const banque = require("../banque.cjs");
const evenements = require("../evenements.cjs");
const fichiers = require("../fichiers-pk.cjs");
const { puisPousser } = require("./envoi.cjs");
const transfert = require("../transfert.cjs");

module.exports = {
  ouvrirBanque: banque.ouvrir,
  fermerBanque: cris.oublier,
  deplacerBanque: banque.deplacer,
  relacherBanque: banque.relacher,
  nommerBoite: banque.nommer,
  decorerBoite: banque.decorer,
  noticePokemon: banque.notice,
  importerPokemon: fichiers.choisirPuisImporter,
  exporterPokemon: fichiers.choisirPuisExporter,
  listerEvenements: evenements.lister,
  recupererEvenement: evenements.recuperer,
  ...puisPousser({
    deposerPokemon: transfert.deposer,
    envoyerPokemon: transfert.envoyer,
    annulerTransfert: transfert.annuler,
    brancherCable: transfert.brancherCable,
    donnerBonbons: transfert.donnerBonbons,
    donnerObjet: transfert.donnerObjet,
  }),
};
