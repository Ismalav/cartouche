// Reprendre dans Cartouche une partie commencée avec un autre émulateur. L'original n'est jamais modifié.
const fs = require("fs");
const path = require("path");
const ailleurs = require("../lib/autres-emulateurs.cjs");
const banque = require("../lib/banque.cjs");
const chemins = require("../lib/chemins.cjs");
const { t } = require("../lib/langue.cjs");
const relance = require("../lib/relance.cjs");
const rom = require("../lib/rom.cjs");
const runs = require("../lib/runs.cjs");
const session = require("../lib/session.cjs");
const { Souci } = require("../lib/util.cjs");
const { demanderChemin } = require("./dialogues.cjs");
const { pousser } = require("./etat.cjs");
const { jeu, jeuxConnus } = require("./jeux.cjs");
const { ficheDeRun } = require("./parties.cjs");

const VIDE = { langue: "en", sauvegardes: [], pokemon: [] };

/** « jeux » : ceux du joueur qui vont avec. « manque » : le nom du jeu à ajouter d'abord. */
async function reconnaitre(fichiers) {
  if (!fichiers.length) return [];
  const { reconnues } = await banque.interroger({
    ...VIDE,
    reconnaitre: fichiers.map(({ chemin }, i) => ({ id: String(i), chemin })),
  });
  const miens = new Set(jeuxConnus().map(({ cle }) => cle));
  return reconnues.flatMap(({ id, jeux: possibles, ...sauvegarde }) => {
    if (!possibles.length || !sauvegarde.dresseur) return [];
    const siens = possibles.filter((cle) => miens.has(cle));
    const manque = siens.length ? null : t(rom.TOUS.find(({ cle }) => cle === possibles[0]).nom);
    return [{ ...fichiers[id], ...sauvegarde, jeux: siens, manque }];
  });
}

const chercher = () => reconnaitre(ailleurs.chercher(jeuxConnus()));

async function regarder(chemin) {
  const infos = fs.statSync(chemin, { throwIfNoEntry: false });
  if (!infos?.isFile() || infos.size > ailleurs.TAILLE_MAX)
    throw new Souci("Ce fichier n'est pas une sauvegarde Pokémon.");
  if (
    !path.relative(chemins.base, chemin).startsWith("..") &&
    !path.isAbsolute(path.relative(chemins.base, chemin))
  )
    throw new Souci("Cette sauvegarde est déjà dans Cartouche.");
  const [trouvee] = await reconnaitre([{ chemin, date: infos.mtimeMs }]);
  if (!trouvee)
    throw new Souci(
      "Sauvegarde non reconnue. Il faut celle faite dans le jeu, pas une sauvegarde instantanée.",
    );
  return trouvee;
}

async function choisir() {
  const chemin = await demanderChemin({
    title: t("Choisis ta sauvegarde"),
    properties: ["openFile"],
    filters: [
      { name: t("Sauvegardes"), extensions: ailleurs.EXTENSIONS.map((extension) => extension.slice(1)) },
      { name: t("Tous les fichiers"), extensions: ["*"] },
    ],
  });
  return chemin && regarder(chemin);
}

/** Crée une partie du jeu d'origine avec une copie de cette sauvegarde. */
async function importer(chemin, cle) {
  if (session.courante()) throw new Souci("Ferme d'abord la partie en cours.");
  const unJeu = jeu(cle);
  const trouvee = await regarder(chemin);
  if (!trouvee.jeux.includes(cle)) throw new Souci("Cette sauvegarde vient d'un autre jeu.");
  const numero = runs.numeroSuivant(cle);
  const id = runs.nouvelId(cle, numero);
  try {
    const sortie = relance.placeSauvegarde({ id, titre: unJeu.titre, jeu: cle });
    fs.mkdirSync(path.dirname(sortie), { recursive: true });
    const { repris } = await banque.interroger({ ...VIDE, reprendre: { source: chemin, sortie } });
    if (!repris) throw new Souci("Impossible de copier cette sauvegarde. L'original est intact.");
    const run = ficheDeRun({ id, unJeu, numero, nom: t`Partie de ${trouvee.dresseur}` });
    runs.enregistrer({ ...run, temps: trouvee.secondes * 1000 });
  } catch (erreur) {
    fs.rmSync(runs.dossier(id), { recursive: true, force: true });
    throw erreur;
  }
  pousser();
  return { run: id, jeu: cle };
}

module.exports = { chercher, choisir, importer, regarder };
