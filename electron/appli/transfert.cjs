// Fait passer des Pokémon entre la banque et la sauvegarde d'un jeu fermé. Chacun n'est qu'à un endroit à
// la fois. On écrit toujours l'arrivée avant le départ : une coupure ne peut pas en perdre un.
const fs = require("fs");
const banque = require("../lib/banque.cjs");
const cadeaux = require("../lib/cadeaux.cjs");
const copies = require("../lib/copies.cjs");
const echanges = require("../lib/echanges.cjs");
const { langue, t } = require("../lib/langue.cjs");
const objetsEvenement = require("../lib/objets-evenement.cjs");
const pokedexGba = require("../lib/pokedex-gba.cjs");
const relance = require("../lib/relance.cjs");
const rom = require("../lib/rom.cjs");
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
  monde: "Un Pokémon d'un jeu modifié ne va que dans ce même jeu, qui ne reçoit que les siens.",
  plein: "Les boîtes de ce jeu sont pleines.",
  change: "Ce Pokémon a changé de place.",
  bloque: "Il est bloqué dans une équipe de combat.",
  lettre: "Il tient une lettre : reprends-la d'abord.",
  dernier: "Garde au moins un Pokémon en forme dans ton équipe.",
  maximum: "Tu en as déjà le maximum.",
  evolution: "Un échange ne le fait pas évoluer. Il lui manque peut-être un objet.",
};

/** Le dernier passage, pour l'annuler tant que la sauvegarde et la banque n'ont pas changé. */
let dernier = null;

const lireBanque = () => (fs.existsSync(banque.fichier) ? fs.readFileSync(banque.fichier, "utf8") : null);

function remettreBanque(contenu) {
  if (contenu === null) return fs.rmSync(banque.fichier, { force: true });
  fs.writeFileSync(`${banque.fichier}.tmp`, contenu, { flush: true });
  fs.renameSync(`${banque.fichier}.tmp`, banque.fichier);
}

const EVOLUTIONS_D_ORIGINE = new Set([undefined, "UNCHANGED"]);

/**
 * Les évolutions par échange de cette partie, ou null si ce sont celles d'origine. Une ancienne run aux
 * évolutions changées ne les a pas notées : personne n'y évolue.
 */
function evolutionsDe({ run, fiche }) {
  if (!fiche) return null;
  const especes = Object.entries(fiche.especes);
  if (!especes.some(([, espece]) => espece.v))
    return EVOLUTIONS_D_ORIGINE.has(run.options?.EvolutionsMod) ? null : [];
  return especes.flatMap(([cle, { v = [] }]) => {
    const [espece, forme = 0] = cle.split("-").map(Number);
    return v.map(([vers, formeVers, objet, talents]) => ({ espece, forme, vers, formeVers, objet, talents }));
  });
}

/** Le même travail que l'outil de la banque, pour la sauvegarde d'un hack. */
function passerParUnHack(cle, genre, { source, sortie, pokemon }) {
  const hack = banque.sauvegardeDe(cle);
  const avant = fs.readFileSync(source);
  const { octets, poses } =
    genre === "envoi" ? hack.poser(avant, cle, pokemon) : hack.retirer(avant, pokemon);
  if (!octets) {
    if (!poses.length) throw new Souci("Impossible de lire tes sauvegardes.");
    return { reussi: false, poses };
  }
  fs.writeFileSync(sortie, octets, { flush: true });
  const verifier = genre === "envoi" ? hack.estIntacte : hack.estBienRetire;
  return { reussi: verifier(avant, fs.readFileSync(sortie), poses), poses };
}

/**
 * Écrit à côté, contrôle, puis remplace d'un coup : la sauvegarde n'est jamais à moitié écrite.
 * « genre » : « envoi » vers le jeu, « retrait » vers la banque, « bonbons », « declencheur » ou « cable ». « ranger » met la
 * banque à jour.
 */
async function ecrire(run, genre, demande, ranger = () => {}) {
  const chemin = relance.fichierSauvegarde(run);
  const sortie = `${chemin}.banque`;
  try {
    const passage = { source: chemin, sortie, ...demande };
    const envoi = rom.aSaSauvegarde(run.jeu)
      ? passerParUnHack(run.jeu, genre, passage)
      : (await banque.interroger({ langue: langue(), sauvegardes: [], pokemon: [], [genre]: passage })).envoi;
    const passes = envoi.poses.filter((pose) => !pose.refus);
    if (envoi.reussi && rom.estDeplacee(run.jeu))
      fs.writeFileSync(sortie, pokedexGba.replacer(fs.readFileSync(chemin), fs.readFileSync(sortie)), {
        flush: true,
      });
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
    return [
      { id: String(i), octets, generation, niveau: vus[i].niveau, experience, talent, monde: vus[i].monde },
    ];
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
  return [arrive, ...evolutionsVues(recus), ...raisons].join(" ");
}

const evolutionsVues = (poses) =>
  poses.filter(({ evolution }) => evolution).map(({ evolution }) => t`Il a évolué en ${evolution} !`);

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
  // Un hack et les jeux officiels ne donnent pas les mêmes numéros aux Pokémon.
  const monde = rom.estHack(run.jeu) ? run.jeu : null;
  const admis = voyageurs.filter((voyageur) => voyageur.monde === monde);
  const refuses = voyageurs
    .filter((voyageur) => voyageur.monde !== monde)
    .map((voyageur) => ({ id: voyageur.id, refus: "monde" }));
  const demande = { pokemon: admis, evolutions: evolutionsDe(partie) };
  const poses = admis.length
    ? await ecrire(run, "envoi", demande, (partis) =>
        banque.retirer(admis.filter((voyageur) => partis.has(voyageur.id)).map(({ octets }) => octets)),
      )
    : [];
  return { texte: bilan([...poses, ...refuses], partie), vue: await page.ouvrir() };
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
  const poses = await ecrire(runs.obtenir(run), "retrait", { pokemon: demandes }, (partis) =>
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

/** La partie, si le joueur a le droit de s'y donner quelque chose. */
function partieLibre(id) {
  if (session.courante()) throw new Souci("Ferme d'abord la partie en cours.");
  const run = runs.obtenir(id);
  if (page.refusDeRecevoir(run)) throw new Souci("Les règles de cette run l'interdisent.");
  if (rom.estHack(run.jeu)) throw new Souci("Pas encore possible dans un jeu modifié.");
  return { ...page.partie(id), run };
}

async function donner(id, genre, demande, dire) {
  const [pose] = await ecrire(runs.obtenir(id), genre, demande);
  if (!pose || pose.refus) throw new Souci(pose ? REFUS[pose.refus] : "Impossible de lire tes sauvegardes.");
  return { texte: dire(pose), vue: await page.ouvrir() };
}

const BONBONS_MAX = 999;

function donnerBonbons(id, nombre) {
  partieLibre(id);
  if (!Number.isInteger(nombre) || nombre < 1 || nombre > BONBONS_MAX) throw new Souci("Nombre invalide.");
  return donner(id, "bonbons", { nombre }, ({ place }) => t`Tu as maintenant ${place} Super Bonbons.`);
}

/** Un objet que Nintendo distribuait, pour aller chercher son Pokémon dans le jeu. */
async function donnerObjet(id, numero) {
  const { run, sauvegarde } = partieLibre(id);
  const objet = sauvegarde.objets?.find((x) => x.numero === numero);
  if (!objet) throw new Souci("Cet objet n'existe pas dans ce jeu.");
  if (objet.possede) throw new Souci("Tu as déjà cet objet.");
  const { lieu } = objetsEvenement.decrire(run.jeu, numero);
  return donner(id, "declencheur", { objet: numero }, () => t`${objet.nom} est dans ton sac. Va ${t(lieu)}.`);
}

/** Comme un échange, mais avec personne. « boite » null : l'équipe. */
function brancherCable(id, boite, place) {
  const partie = partieLibre(id);
  const { equipe, boites } = partie.sauvegarde;
  const pokemon = (boite === null ? equipe : boites[boite]?.places)?.[place];
  if (!pokemon) throw new Souci("Cette place est vide.");
  const evolutions = evolutionsDe(partie);
  if (evolutions && !evolutions.length)
    throw new Souci(
      "Cette run ne connaît aucune évolution par échange. Avant la 1.18, elles n'étaient pas notées.",
    );
  const demande = { boite, place, octets: pokemon.octets, evolutions };
  return donner(id, "cable", demande, ({ evolution }) => t`Il a évolué en ${evolution} !`);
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

module.exports = { deposer, envoyer, annuler, brancherCable, donnerBonbons, donnerObjet, evolutionsDe };
