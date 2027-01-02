const { spawn } = require("child_process");
const path = require("path");

const arreter = (processus) => processus.kill();

module.exports = {
  exe: (nom) => nom,
  /** Un outil compilé avec Cartouche. */
  outil: (nom) => nom,
  /** Là où melonDS cherche ses données : à côté de son programme. */
  portable: (temoin) => path.join(path.dirname(temoin), "portable"),
  envMelon: {},
  envMgba: {},
  pleinEcranMgba: 1,
  pleinEcranAzahar: true,
  // Chargé à l'usage : ce fichier ouvre les bibliothèques de l'écran.
  ouvert: async (fichier) => require("../../linux/processus.cjs").enMarche(fichier),
  lancer: spawn,
  arreter,
  forcer: arreter,
  examiner: async () => null,
};
