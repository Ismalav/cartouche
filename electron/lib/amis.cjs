// Le joueur en ligne : son pseudo, et les gens avec qui il a joué. Rien n'est gardé sur un serveur.
const path = require("path");
const chemins = require("./chemins.cjs");
const { Souci, lire, ecrire } = require("./util.cjs");

const PSEUDO_MAX = 16;
const AMIS_MAX = 30;
const IDENTIFIANT = /^[0-9A-Za-z]{22}$/;
const CLE = /^[0-9a-f]{64}$/;

const fichier = path.join(chemins.base, "enligne.json");

const profil = () => ({ pseudo: "", visible: true, amis: [], ...lire(fichier, {}) });
const modifier = (changes) => ecrire(fichier, { ...profil(), ...changes });

/** Un pseudo vient aussi des autres : sans retour à la ligne ni caractère invisible. */
const nettoyer = (pseudo) =>
  [
    ...String(pseudo ?? "")
      .normalize("NFC")
      .replace(/[\p{C}\p{Zl}\p{Zp}]/gu, "")
      .replace(/\s+/g, " ")
      .trim(),
  ]
    .slice(0, PSEUDO_MAX)
    .join("")
    .trim();

function nommer(pseudo) {
  const propre = nettoyer(pseudo);
  if (!propre) throw new Souci("Choisis un pseudo.");
  modifier({ pseudo: propre });
}

const montrer = (visible) => modifier({ visible: visible === true });

/** « cle » : le secret que seuls ces deux joueurs connaissent, pour se retrouver plus tard. */
function noter({ id, pseudo, cle }) {
  if (!IDENTIFIANT.test(id) || !CLE.test(cle)) throw new Souci("Cet ami ne peut pas être ajouté.");
  const { amis } = profil();
  const connu = amis.find((ami) => ami.id === id);
  if (!connu && amis.length >= AMIS_MAX) throw new Souci("Ta liste d'amis est pleine.");
  const ami = { depuis: Date.now(), ...connu, id, pseudo: nettoyer(pseudo) || "?", cle, vu: Date.now() };
  modifier({ amis: [ami, ...amis.filter((autre) => autre.id !== id)] });
  return ami;
}

/** Un ami connecté : son pseudo a pu changer. */
function saluer(id, pseudo) {
  const { amis } = profil();
  const vu = (ami) => ({ ...ami, pseudo: nettoyer(pseudo) || ami.pseudo, vu: Date.now() });
  modifier({ amis: amis.map((ami) => (ami.id === id ? vu(ami) : ami)) });
}

const oublier = (id) => modifier({ amis: profil().amis.filter((ami) => ami.id !== id) });

module.exports = { AMIS_MAX, nettoyer, profil, nommer, montrer, noter, saluer, oublier };
