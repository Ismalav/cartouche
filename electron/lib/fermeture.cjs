// Suit la fermeture d'un émulateur. Il lui arrive de rester figé : chaque fermeture est notée avec sa
// durée, et un programme qui tarde est examiné avant d'être arrêté de force.
const path = require("path");
const chemins = require("./chemins.cjs");
const journal = require("./journal.cjs");
const { programme } = require("./plateforme/index.cjs");
const { attendre } = require("./util.cjs");

/** Une fermeture normale prend moins d'une seconde. */
const ALERTE = 3000;
/** L'émulateur écrit peut-être encore une sauvegarde : on ne l'arrête pas plus tôt. */
const LIMITE = 15_000;
const PAS = 250;

const enSecondes = (ms) => `${(ms / 1000).toFixed(1)} s`;

/** Note où le programme est bloqué, si le système sait le dire. */
async function examiner(nom, processus) {
  const fichier = path.join(chemins.base, `fige-${nom}.txt`);
  const ou = await programme.examiner(processus, fichier).catch((erreur) => erreur.message);
  if (ou) journal.noter(nom, "figé, relevé dans", path.basename(fichier), `:\n${ou}`);
}

/** À appeler après avoir demandé la fermeture. « ouvert » : vrai tant que le programme tourne. */
async function suivre({ nom, processus, ouvert }, { alerte = ALERTE, limite = LIMITE } = {}) {
  const debut = performance.now();
  const duree = () => performance.now() - debut;
  let alertee = false;
  while (ouvert() && duree() < limite) {
    if (!alertee && duree() >= alerte) {
      alertee = true;
      journal.noter(nom, `ne s'est pas fermé après ${enSecondes(duree())}`);
      examiner(nom, processus);
    }
    await attendre(PAS);
  }
  if (!ouvert()) {
    journal.noter(nom, `s'est fermé normalement en moins de ${enSecondes(duree())}`);
    return true;
  }
  journal.noter(nom, `arrêté de force après ${enSecondes(duree())}`);
  programme.forcer(processus);
  return false;
}

module.exports = { suivre };
