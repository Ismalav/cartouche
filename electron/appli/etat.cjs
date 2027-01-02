// Tout ce que la page affiche, envoyé d'un bloc à chaque changement.
const fs = require("fs");
const { app } = require("electron");
const amis = require("../lib/amis.cjs");
const runs = require("../lib/runs.cjs");
const touches = require("../lib/touches.cjs");
const combinaisons = require("../lib/combinaisons.cjs");
const outils = require("../lib/outils.cjs");
const { paquets } = require("../lib/plateforme/index.cjs");
const session = require("../lib/session.cjs");
const prereglages = require("../lib/prereglages.cjs");
const obs = require("../lib/obs.cjs");
const { rendus, rendusDs } = require("../lib/carte.cjs");
const objetsEvenement = require("../lib/objets-evenement.cjs");
const visuels = require("../lib/visuels.cjs");
const rom = require("../lib/rom.cjs");
const { trier } = require("../lib/ordre.cjs");
const relance = require("../lib/relance.cjs");
const { t } = require("../lib/langue.cjs");
const { reglages, langueVoulue, nouveautesNonLues } = require("./reglages.cjs");
const { leDossier, consolesUtiles, jeux } = require("./jeux.cjs");
const cadeaux = require("./cadeaux.cjs");
const { tirageDe, optionsDe, limiteDe, reglesDe, soinsDe } = require("./defi.cjs");
const { graphismesDe } = require("./graphismes.cjs");
const themes = require("./themes.cjs");
const commun = require("./commun.cjs");

/** L'émulateur lit ses touches au démarrage. Seule la manette relayée par Cartouche change tout de suite. */
function touchesAReprendre(lesTouches) {
  const lancees = session.touches();
  if (!lancees) return false;
  const lues = (x) => JSON.stringify(session.courante().relais ? x.clavier : x);
  return lues(touches.completer(lancees)) !== lues(lesTouches);
}

function etat() {
  // Un jeu sans sa ROM n'a pas de place dans le menu. Il revient avec ses runs dès que la ROM est là.
  const liste = runs.lister();
  const choisis = reglages();
  const lesTouches = touches.completer(choisis.touches);
  const contenu = leDossier();
  const present = (x) => fs.existsSync(x.chemin);
  return {
    reglages: {
      ...choisis,
      touches: lesTouches,
      raccourcis: combinaisons.completer(choisis.raccourcis, lesTouches.clavier),
    },
    themes: themes.pourLaPage(),
    enligne: amis.profil(),
    langue: langueVoulue(),
    version: app.getVersion(),
    maj: commun.maj.etat(),
    nouveautes: nouveautesNonLues(),
    cadeau: cadeaux.enAttente(),
    carte: commun.carte,
    rendus,
    rendusDs,
    prets: consolesUtiles().every((c) => outils.prets(c)),
    tache: commun.tache && { ...commun.tache, texte: t(commun.tache.texte) },
    session: session.courante(),
    touchesAReprendre: touchesAReprendre(lesTouches),
    tirage: tirageDe(session.courante()),
    enchaine: commun.enchaine,
    lien: commun.lien(),
    mesPrereglages: prereglages.lister(),
    supprimees: runs.supprimees(),
    adresseObs: obs.ADRESSE,
    fulldex: !!paquets.fulldex,
    outils: Object.values(outils.outils).map(({ nom, version, licence, depot }) => ({
      nom,
      version,
      licence,
      depot,
    })),
    dossier: contenu.chemin,
    absents: jeux()
      .filter((j) => !present(j))
      .map((j) => t(j.nom)),
    autres: contenu.autres
      .filter((x) => present(x) && !jeux().some((j) => j.chemin === x.chemin))
      .map(({ cle, console: c, nom }) => ({ cle, console: c, nom: t(nom), logo: visuels.versionLogo(cle) })),
    jeux: trier(jeux().filter(present), choisis.ordre, liste).map((unJeu) => {
      const choix = choisis.fonds?.[unJeu.cle] ?? "auto";
      const fond = visuels.fond(unJeu.cle, choix, liste);
      return {
        cle: unJeu.cle,
        nom: t(unJeu.nom),
        console: rom.consoleDe(unJeu.cle),
        famille: rom.famille(unJeu.cle),
        libre: rom.estLibre(unJeu.cle),
        hack: rom.estHack(unJeu.cle),
        objetsEvenement: objetsEvenement.lister(unJeu.cle).map(({ numero, nom, pokemon, lieu }) => ({
          numero,
          nom: t(nom),
          pokemon: pokemon.map((x) => t(x.nom)).join(", "),
          lieu: t(lieu),
        })),
        intacte: unJeu.intacte,
        depart: relance.aDepart(unJeu.cle),
        logo: visuels.versionLogo(unJeu.cle),
        choixFond: choix,
        graphismes: graphismesDe(unJeu.cle),
        illustration: !!visuels.deRom(unJeu.cle, "fond"),
        fond: fond && { genre: fond.genre, version: fond.version },
      };
    }),
    // La seed et le journal restent hors de l'interface tant que l'utilisateur ne les demande pas.
    runs: liste.map(({ seed, mod, niveaux, tombes, ...run }) => ({
      ...run,
      ephemere: runs.estEphemere(run),
      options: optionsDe(run),
      morts: run.morts ?? 0,
      limite: limiteDe({ ...run, niveaux }),
      regles: reglesDe(run),
      soins: soinsDe(run),
      meneur: run.meneur
        ? { nom: run.meneur.n[langueVoulue() === "en" ? 1 : 0], niveau: run.meneur.niveau }
        : null,
      emplacements: runs.emplacements(run),
    })),
  };
}

const pousser = () => {
  if (commun.fen && !commun.fen.isDestroyed()) commun.fen.webContents.send("etat", etat());
};

const envoyerFiche = (v) => {
  if (commun.fen && !commun.fen.isDestroyed()) commun.fen.webContents.send("fiche", v);
};

module.exports = { etat, pousser, envoyerFiche };
