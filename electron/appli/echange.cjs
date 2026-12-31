// L'échange de deux Pokémon entre deux banques. L'ordre des étapes garantit que personne ne perd le
// sien : on ne donne son Pokémon qu'une fois sûr que l'autre l'a enregistré.
const fs = require("fs");
const path = require("path");
const amis = require("../lib/amis.cjs");
const banque = require("../lib/banque.cjs");
const chemins = require("../lib/chemins.cjs");
const colis = require("../lib/colis.cjs");
const copies = require("../lib/copies.cjs");
const echanges = require("../lib/echanges.cjs");
const { Souci, lire, ecrire } = require("../lib/util.cjs");
const page = require("./banque.cjs");

/** L'échange en cours, écrit sur le disque : il survit à une coupure ou à une fermeture. */
const journal = path.join(chemins.base, "echange.json");
const enCours = () => lire(journal, null);
const finir = () => fs.rmSync(journal, { force: true });

function rangeA({ boite, place }) {
  const range = banque.boites()[boite]?.places[place];
  if (!range) throw new Souci("Cette place est vide.");
  return range;
}

function emballer(boite, place) {
  page.refuserRetenu({ boite, place });
  return colis.emballer(rangeA({ boite, place }));
}

/** Contrôle le Pokémon reçu, et le décrit pour la page. */
async function regarder(recu) {
  const range = colis.deballer(recu);
  const pokemon = await page.apercu(range).catch((erreur) => {
    console.error("Pokémon reçu :", erreur.message);
    return null;
  });
  if (!pokemon) throw new Souci("Ce Pokémon est abîmé. L'échange est annulé.");
  return pokemon;
}

/** Première étape : le Pokémon reçu est à l'abri, rien n'a encore quitté la banque. */
async function preparer({ id, ami, boite, place, octets, recu, pseudo }) {
  suspendre();
  if (echanges.estRefuse(id)) throw new Souci("Cet échange n'existe plus.");
  if (rangeA({ boite, place }).octets !== octets) throw new Souci("Ce Pokémon a changé de place.");
  page.refuserRetenu({ boite, place });
  const cleRecue = page.cleDe(await regarder(recu));
  const range = { ...colis.deballer(recu), ami: amis.nettoyer(pseudo), date: Date.now() };
  copies.copier(banque.fichier, "banque", "echanges");
  ecrire(journal, { id, ami, donne: octets, recu: range, cleDonnee: page.cleDansLaBanque(octets), cleRecue });
}

/** Deuxième étape, quand l'autre a dit que le sien est à l'abri aussi. */
async function conclure() {
  const echange = enCours();
  if (!echange) throw new Souci("Cet échange n'existe plus.");
  terminer(echange);
  finir();
  return page.relire();
}

function terminer(echange) {
  banque.echanger(echange.donne, echange.recu);
  echanges.noterConclu(echange);
}

/**
 * La liaison a coupé après la première étape : l'autre a peut-être déjà conclu. On ne touche à rien
 * avant de le lui avoir demandé.
 */
function suspendre() {
  const echange = enCours();
  if (!echange) return false;
  if (echange.id) echanges.attendre(echange);
  else banque.ranger([echange.recu]); // coupé avant la 1.17.0
  finir();
  return true;
}

/**
 * L'autre joueur demande si l'échange a eu lieu. S'il le demande, c'est qu'il a déjà mis notre Pokémon à
 * l'abri : s'il attend aussi ici, on peut conclure.
 */
function repondre(ami, id) {
  if (enCours()?.id === id) return "attendre";
  const echange = echanges.enAttente(ami, id);
  if (echange) terminer(echange);
  if (echange || echanges.estConclu(id)) return "conclu";
  echanges.noterRefuse(id);
  return "refuse";
}

/** La réponse de l'autre joueur. Faux si cet échange n'attendait plus. */
function trancher(ami, id, conclu) {
  const echange = echanges.enAttente(ami, id);
  if (!echange) return false;
  if (conclu) terminer(echange);
  else echanges.noterRefuse(id);
  return true;
}

module.exports = { emballer, regarder, preparer, conclure, abandonner: finir, suspendre, repondre, trancher };
