// Fait passer des Pokémon entre la banque et la sauvegarde d'un jeu fermé. Chacun n'est qu'à un endroit à
// la fois. On écrit toujours l'arrivée avant le départ : une coupure ne peut pas en perdre un.
const fs = require("fs");
const banque = require("../lib/banque.cjs");
const cadeaux = require("../lib/cadeaux.cjs");
const copies = require("../lib/copies.cjs");
const echanges = require("../lib/echanges.cjs");
const { t } = require("../lib/langue.cjs");
const relance = require("../lib/relance.cjs");
const runs = require("../lib/runs.cjs");
const session = require("../lib/session.cjs");
const { Souci } = require("../lib/util.cjs");
const page = require("./banque.cjs");

const REFUS = {
  illisible: "Ce Pokémon est illisible.",
  ancien: "Ce jeu est trop ancien pour lui.",
  oeuf: "Un œuf ne peut aller que dans un jeu de la même génération.",
  espece: "Ce Pokémon n'existe pas dans ce jeu.",
  attaque: "Une de ses attaques n'existe pas dans ce jeu.",
  plein: "Les boîtes de ce jeu sont pleines.",
  change: "Ce Pokémon a changé de place.",
  bloque: "Il est bloqué dans une équipe de combat.",
  dernier: "Garde au moins un Pokémon en forme dans ton équipe.",
};

/** Le dernier passage, pour l'annuler tant que la sauvegarde et la banque n'ont pas changé. */
let dernier = null;

const lireBanque = () => (fs.existsSync(banque.fichier) ? fs.readFileSync(banque.fichier, "utf8") : null);

function remettreBanque(contenu) {
  if (contenu === null) return fs.rmSync(banque.fichier, { force: true });
  fs.writeFileSync(`${banque.fichier}.tmp`, contenu, { flush: true });
  fs.renameSync(`${banque.fichier}.tmp`, banque.fichier);
}

/**
 * Écrit à côté, contrôle, puis remplace d'un coup : la sauvegarde n'est jamais à moitié écrite.
 * « genre » : « envoi » vers le jeu, ou « retrait » vers la banque. « ranger » met la banque à jour.
 */
async function ecrire(run, genre, pokemon, ranger) {
  const chemin = relance.fichierSauvegarde(run);
  const sortie = `${chemin}.banque`;
  try {
    const { envoi } = await banque.interroger({
      langue: "en",
      sauvegardes: [],
      pokemon: [],
      [genre]: { source: chemin, sortie, pokemon },
    });
    const passes = envoi.poses.filter((pose) => !pose.refus);
    if (envoi.reussi)
      remplacer({ run, genre, chemin, sortie }, () => ranger(new Set(passes.map(({ id }) => id))));
    else if (passes.length) throw new Souci("La sauvegarde n'a pas passé le contrôle. Rien n'a été modifié.");
    return envoi.poses;
  } finally {
    fs.rmSync(sortie, { force: true });
  }
}

function remplacer({ run, genre, chemin, sortie }, ranger) {
  const banqueAvant = lireBanque();
  const copie = copies.copier(chemin, "banque", run.id);
  const ecrite = fs.readFileSync(sortie);
  if (genre === "retrait") ranger();
  try {
    fs.renameSync(sortie, chemin);
  } catch (erreur) {
    remettreBanque(banqueAvant);
    throw erreur;
  }
  if (genre === "envoi") ranger();
  dernier = {
    run: run.id,
    genre,
    chemin,
    copie,
    avant: { reprise: !!run.reprise, passage: run.passage },
    ecrite,
    banqueAvant,
    banqueApres: lireBanque(),
  };
  // L'état de reprise contient l'ancienne sauvegarde : « Continuer » repart de celle du jeu.
  runs.modifier(run.id, { reprise: false, passage: Date.now() });
}

/** Les Pokémon choisis, avec le niveau qu'ils ont dans la banque. */
function preparer(boite, place, { fiche, run }) {
  const places = banque.boites()[boite]?.places ?? [];
  const vus = page.vue().boites[boite]?.places ?? [];
  return places.flatMap((range, i) => {
    if (!vus[i] || (place !== null && place !== i) || echanges.retenu(range.octets)) return [];
    const experience = banque.experienceDansLeJeu(vus[i], fiche, run.options);
    const { octets, generation } = range;
    const talent = cadeaux.reconnaitre({ octets, generation })?.talent;
    return [{ id: String(i), octets, generation, niveau: vus[i].niveau, experience, talent }];
  });
}

function raisonsDe(poses) {
  const refus = new Set(poses.map((pose) => pose.refus).filter(Boolean));
  return [...refus].map((raison) => t(REFUS[raison]));
}

function bilan(poses, partie) {
  const recus = poses.filter((pose) => !pose.refus);
  const raisons = raisonsDe(poses);
  if (!recus.length) throw new Souci(raisons.join(" "));
  const nom = partie.sauvegarde.boites[recus[0].boite]?.nom || t`Boîte ${recus[0].boite + 1}`;
  const arrive =
    recus.length === 1
      ? t`Il t'attend dans « ${nom} ».`
      : t`${recus.length} Pokémon envoyés, dès « ${nom} ».`;
  return [arrive, ...raisons].join(" ");
}

/** « place » null : toute la boîte. */
async function envoyer(id, boite, place) {
  if (session.courante()) throw new Souci("Ferme d'abord la partie en cours.");
  const partie = page.partie(id);
  const run = runs.obtenir(id);
  const refus = page.refusDeRecevoir(run);
  if (refus) throw new Souci(refus);
  if (place !== null) page.refuserRetenu({ boite, place });
  const voyageurs = preparer(boite, place, partie);
  if (!voyageurs.length) throw new Souci("Cette place est vide.");
  const poses = await ecrire(run, "envoi", voyageurs, (partis) =>
    banque.retirer(voyageurs.filter((voyageur) => partis.has(voyageur.id)).map(({ octets }) => octets)),
  );
  return { texte: bilan(poses, partie), vue: await page.ouvrir() };
}

/** « boite » null : l'équipe. « place » null : tous ceux de la boîte. */
async function deposer(run, boite, place) {
  if (session.courante()) throw new Souci("Ferme d'abord la partie en cours.");
  const partie = page.partie(run);
  const { equipe, boites } = partie.sauvegarde;
  const partants = (boite === null ? equipe : (boites[boite]?.places ?? [])).flatMap((pokemon, i) =>
    pokemon && (place === null || place === i) ? [{ id: String(i), place: i, pokemon }] : [],
  );
  if (!partants.length) throw new Souci("Cette place est vide.");
  const demandes = partants.map(({ pokemon, ...ou }) => ({ ...ou, boite, octets: pokemon.octets }));
  const poses = await ecrire(runs.obtenir(run), "retrait", demandes, (partis) =>
    banque.ranger(
      partants.filter((p) => partis.has(p.id)).map(({ pokemon }) => page.pourLaBanque(partie, pokemon)),
    ),
  );
  const deposes = poses.filter((pose) => !pose.refus).length;
  const raisons = raisonsDe(poses);
  if (!deposes) throw new Souci(raisons.join(" "));
  return {
    texte: [t`${deposes} Pokémon dans la banque.`, ...raisons].join(" "),
    vue: await page.ouvrir(),
  };
}

const inchange = ({ chemin, ecrite, banqueApres }) =>
  fs.existsSync(chemin) && fs.readFileSync(chemin).equals(ecrite) && lireBanque() === banqueApres;

/** Remet la sauvegarde et la banque comme avant le dernier passage. */
async function annuler() {
  if (session.courante()) throw new Souci("Ferme d'abord la partie en cours.");
  if (!dernier || !inchange(dernier))
    throw new Souci("La sauvegarde ou la banque a changé : on ne peut plus annuler.");
  const { run, genre, chemin, copie, avant, banqueAvant } = dernier;
  const sortie = `${chemin}.banque`;
  if (genre === "envoi") remettreBanque(banqueAvant);
  fs.copyFileSync(copie, sortie);
  fs.renameSync(sortie, chemin);
  if (genre === "retrait") remettreBanque(banqueAvant);
  runs.modifier(run, avant);
  dernier = null;
  return page.ouvrir();
}

module.exports = { deposer, envoyer, annuler };
