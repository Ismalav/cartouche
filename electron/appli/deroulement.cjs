// Ce que l'appli fait quand une partie commence, change ou se termine.
const { volume } = require("../lib/plateforme/index.cjs");
const { rendus } = require("../lib/carte.cjs");
const relance = require("../lib/relance.cjs");
const rom = require("../lib/rom.cjs");
const runs = require("../lib/runs.cjs");
const session = require("../lib/session.cjs");
const commun = require("./commun.cjs");
const { limiteDe, optionsDe, phraseLimite, reglesDe } = require("./defi.cjs");
const { envoyerFiche, pousser } = require("./etat.cjs");
const { tourFiche } = require("./fiche.cjs");
const { jeu } = require("./jeux.cjs");
const lien = require("./lien.cjs");
const { avecRapport } = require("./rapport.cjs");
const { reglages } = require("./reglages.cjs");
const { montrerStatut } = require("./statut-discord.cjs");
const { dire, direEnJeu, fermerPastille } = require("./messages.cjs");
const { compterRuns } = require("./succes.cjs");
const { arreterVeille, commencerVeille } = require("./raccourcis.cjs");

/** La partie déjà annoncée, reconnue à son programme. */
let annonce = 0;

session.ev.on("maj", () => {
  const courante = session.courante();
  if (courante) commencerVeille();
  montrerStatut();
  pousser();
  if (!courante?.pret || annonce === courante.pid) return;
  annonce = courante.pid;
  lien.ouvrir(courante.run);
  const joue = runs.obtenir(courante.run);
  // La mémoire d'un jeu libre n'est pas rangée comme celle d'un jeu connu : la lire donnerait n'importe quoi.
  if (!rom.estLibre(joue.jeu)) tourFiche(courante.pid);
  if (reglesDe(joue))
    setTimeout(() => {
      if (session.courante()?.pid === courante.pid)
        relance.preparer(jeu(joue.jeu), rom.famille(joue.jeu), optionsDe(joue));
    }, 45000);
  if (reglages().son)
    volume.surManette().then((oui) => {
      if (oui)
        setTimeout(() => {
          if (session.courante()?.pid === courante.pid)
            direEnJeu(
              "Le son sort sur ta manette. Choisis ton casque ou tes enceintes dans les réglages de son.",
              6000,
            );
        }, 5500);
    });
  const limite = limiteDe(runs.obtenir(courante.run));
  if (limite?.nom)
    setTimeout(() => {
      if (session.courante()?.pid === courante.pid) direEnJeu(phraseLimite(limite));
    }, 3000);
});

/** L'image ne bouge plus mais la musique continue : sans ce message, le joueur ne sait pas s'en sortir. */
session.ev.on("fige", (aUneSauvegarde) =>
  direEnJeu(
    aUneSauvegarde
      ? "Le jeu s'est figé. Échap, puis charge ta sauvegarde ou redémarre le jeu."
      : "Le jeu s'est figé. Échap, puis redémarre le jeu.",
    15_000,
  ),
);

session.ev.on("souci", (x) => {
  dire(x, "erreur");
});

/**
 * Une run IronMon perdue ne sert plus : on rend la place, les statistiques restent. En cas d'échec, la
 * run suivante s'en charge.
 */
function effacerPerdue(id) {
  const run = id && runs.obtenir(id);
  if (!run?.finie || !runs.estEphemere(run)) return;
  try {
    runs.alleger(run);
  } catch (e) {
    console.error("Allègement :", e.message);
  }
}

session.ev.on("fin", (erreur, id, rendu) => {
  arreterVeille();
  lien.fermer();
  montrerStatut();
  // « enchaine » : le jeu va rouvrir tout de suite, ou la run suivante s'en charge.
  if (!erreur && !commun.enchaine) effacerPerdue(id);
  pousser();
  fermerPastille();
  envoyerFiche(null);
  // Vulkan plante sur quelques cartes graphiques. Un choix fait dans Options n'est pas remis en cause.
  const proposer = rendu === "vulkan" && reglages().rendu === "auto" && rendus.includes("opengl");
  if (erreur) dire(avecRapport(erreur), "erreur", proposer ? { opengl: id } : {});
  if (!commun.enchaine) compterRuns();
  if (commun.fen && !commun.fen.isDestroyed()) {
    commun.fen.show();
    commun.fen.focus();
  }
});
