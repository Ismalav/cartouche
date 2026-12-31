// Préréglages du joueur. Ils ne contiennent que des options : ils servent pour tous les jeux et toutes
// les versions.
const path = require("path");
const crypto = require("crypto");
const chemins = require("./chemins.cjs");
const options = require("./options.cjs");
const { Souci, lire, ecrire } = require("./util.cjs");
const { t } = require("./langue.cjs");
const FICHIER = path.join(chemins.base, "prereglages.json");
const lister = () => lire(FICHIER, []).map((p) => ({ ...p, options: options.completer(p.options) }));

const propre = (nom) => {
  nom = String(nom ?? "")
    .trim()
    .slice(0, 30);
  if (!nom) throw new Souci("Donne un nom au préréglage.");
  return nom;
};

const obtenir = (id) => {
  const existant = lister().find((x) => x.id === id);
  if (!existant) throw new Souci("Ce préréglage n'existe plus.");
  return existant;
};

/**
 * Les préréglages fournis se modifient aussi : ma version prend leur place sous le même identifiant, et
 * la supprimer rend l'originale.
 */
const FOURNIS = { leger: "Léger", nuzlocke: "Nuzlocke", hardcore: "Hardcore", chaos: "Chaos" };

/**
 * Sans id : en crée un. Avec id : change son nom ou ses options. Le nom reste unique, sinon on ne les
 * distingue plus.
 */
function garder({ id, nom, options: choisies }) {
  const neuf =
    Object.hasOwn(FOURNIS, id ?? "") && !lister().some((x) => x.id === id)
      ? [{ id, nom: t(FOURNIS[id]), options: options.PREREGLAGES[id] }]
      : [];
  const liste = [...lister(), ...neuf];
  const avant = id ? (neuf[0] ?? obtenir(id)) : null;
  const garde = {
    id: id ?? crypto.randomBytes(4).toString("hex"),
    nom: nom === undefined && avant ? avant.nom : propre(nom),
    options: choisies === undefined && avant ? avant.options : options.valider(choisies),
  };
  if (liste.some((x) => x.id !== garde.id && x.nom.toLowerCase() === garde.nom.toLowerCase()))
    throw new Souci(t`Tu as déjà un préréglage « ${garde.nom} ». Choisis un autre nom.`);
  ecrire(FICHIER, avant ? liste.map((x) => (x.id === id ? garde : x)) : [...liste, garde]);
  return garde.id;
}

const supprimer = (id) =>
  ecrire(
    FICHIER,
    lister().filter((x) => x.id !== id),
  );

/** Prend le premier nom libre : « Vidéo », « Vidéo 2 »… */
function ajouter({ nom, options: choisies }) {
  const liste = lister();
  const meme = liste.find(
    (x) =>
      x.nom.toLowerCase() === nom.toLowerCase() &&
      options.TOUTES.every((d) => x.options[d.id] === choisies[d.id]),
  );
  if (meme) return meme.id;
  const noms = new Set(liste.map((x) => x.nom.toLowerCase()));
  const base = propre(nom).slice(0, 26);
  let nomLibre = base;
  for (let i = 2; noms.has(nomLibre.toLowerCase()); i++) nomLibre = `${base} ${i}`;
  return garder({ nom: nomLibre, options: choisies });
}

module.exports = { FOURNIS, lister, garder, supprimer, ajouter };
