// Les copies de sécurité faites avant de toucher à une sauvegarde ou à la banque.
const fs = require("fs");
const path = require("path");
const chemins = require("./chemins.cjs");
const { horodatage } = require("./util.cjs");

const GARDEES = 10;

/** Copie le fichier dans copies/<sous-dossier>, n'y garde que les dernières et rend l'adresse de celle-ci. */
function copier(chemin, ...sousDossier) {
  const dossier = path.join(chemins.copies, ...sousDossier);
  fs.mkdirSync(dossier, { recursive: true });
  const copie = path.join(dossier, `${horodatage()}_${path.basename(chemin)}`);
  fs.copyFileSync(chemin, copie);
  for (const ancienne of fs.readdirSync(dossier).sort().slice(0, -GARDEES))
    fs.rmSync(path.join(dossier, ancienne));
  return copie;
}

module.exports = { copier };
