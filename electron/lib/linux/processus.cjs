// Regarde la mémoire d'un programme lancé par Cartouche. Linux ne le permet que pour ses propres enfants,
// ce qui suffit : c'est Cartouche qui lance l'émulateur.
const fs = require("fs");
const x11 = require("./x11.cjs");

const programmes = new Map(); // descripteur → pid

function ouvrir(pid) {
  const descripteur = fs.openSync(`/proc/${pid}/mem`, "r+");
  programmes.set(descripteur, pid);
  return descripteur;
}

function fermer(descripteur) {
  programmes.delete(descripteur);
  fs.closeSync(descripteur);
}

function lire(descripteur, adresse, taille) {
  const octets = Buffer.alloc(taille);
  try {
    return fs.readSync(descripteur, octets, 0, taille, adresse) === taille ? octets : null;
  } catch {
    return null;
  }
}

const ecrire = (descripteur, adresse, octets) =>
  fs.writeSync(descripteur, octets, 0, octets.length, adresse) === octets.length;

/** Zones de mémoire lisibles et modifiables d'au moins « mini » octets. */
function* zones(descripteur, mini) {
  const plan = fs.readFileSync(`/proc/${programmes.get(descripteur)}/maps`, "latin1");
  for (const [, debut, fin] of plan.matchAll(/^([0-9a-f]+)-([0-9a-f]+) rw/gm)) {
    const base = parseInt(debut, 16);
    const taille = parseInt(fin, 16) - base;
    if (taille >= mini) yield { base, taille };
  }
}

/** Image d'une fenêtre : { l, h, px } en BVRA. */
function photographier(fenetre) {
  const place = fenetre && x11.place(fenetre);
  const px = place && x11.image(fenetre, place);
  if (!px || px.length !== place.l * place.h * 4) return null;
  for (let i = 3; i < px.length; i += 4) px[i] = 255;
  return { l: place.l, h: place.h, px };
}

/** Ce programme tourne-t-il déjà ? « fichier » : son chemin complet. */
const enMarche = (fichier) =>
  fs
    .readdirSync("/proc")
    .filter((nom) => /^\d+$/.test(nom))
    .some((pid) => {
      try {
        return fs.readlinkSync(`/proc/${pid}/exe`) === fichier;
      } catch {
        return false; // terminé entre-temps, ou lancé par un autre utilisateur
      }
    });

module.exports = { ouvrir, fermer, lire, ecrire, zones, photographier, enMarche };
