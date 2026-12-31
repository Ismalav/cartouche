const amis = require("../../lib/amis.cjs");
const echanges = require("../../lib/echanges.cjs");
const echange = require("../echange.cjs");
const page = require("../banque.cjs");
const { puisPousser } = require("./envoi.cjs");

module.exports = {
  ...puisPousser({
    choisirPseudo: amis.nommer,
    seMontrer: amis.montrer,
    noterAmi: amis.noter,
    saluerAmi: amis.saluer,
    oublierAmi: (id) => {
      echanges.oublierAmi(id);
      amis.oublier(id);
    },
  }),
  ouvrirBoites: page.relire,
  emballerPokemon: echange.emballer,
  regarderPokemon: echange.regarder,
  preparerEchange: echange.preparer,
  conclureEchange: echange.conclure,
  abandonnerEchange: echange.abandonner,
  suspendreEchange: echange.suspendre,
  echangesEnAttente: echanges.attendus,
  repondreEchange: echange.repondre,
  trancherEchange: echange.trancher,
};
