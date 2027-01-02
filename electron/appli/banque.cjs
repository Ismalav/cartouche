// Rassemble pour la page la banque et les Pokémon de chaque partie sauvegardée.
const path = require("path");
const fs = require("fs");
const banque = require("../lib/banque.cjs");
const cadeaux = require("../lib/cadeaux.cjs");
const chemins = require("../lib/chemins.cjs");
const echanges = require("../lib/echanges.cjs");
const fondsBoites = require("../lib/fonds-boites.cjs");
const fvx = require("../lib/fvx.cjs");
const { GENERATION, dernierPokemon, estGameBoy, generation } = require("../lib/familles.cjs");
const { langue, t } = require("../lib/langue.cjs");
const objetsEvenement = require("../lib/objets-evenement.cjs");
const pokedex = require("../lib/pokedex.cjs");
const relance = require("../lib/relance.cjs");
const rom = require("../lib/rom.cjs");
const runs = require("../lib/runs.cjs");
const { seuilShiny } = require("../lib/suivi.cjs");
const { Souci, lireSansSouci } = require("../lib/util.cjs");
const { jeuxConnus } = require("./jeux.cjs");

/** Lu à l'ouverture de la page : aucun jeu ne tourne pendant qu'elle est affichée. */
let parties = new Map(); // run → { run, fiche, sauvegarde, presents }
let ranges = new Map(); // octets → description
let talents = [];
let fonds = []; // [{ jeu, fonds }], les plus nets d'abord
let langueLue = "";

/** La banque commence à la génération 3 : avant, un Pokémon n'a ni talent ni nature, et rien ne le distingue. */
const accepte = (cle) => !estGameBoy(rom.famille(cle));

/** Les runs dont la partie existe encore, la dernière jouée d'abord. */
const sauvegardees = () =>
  runs
    .lister()
    .filter((run) => !run.allegee && accepte(run.jeu) && jeuxConnus().some((jeu) => jeu.cle === run.jeu))
    .map((run) => ({ run, chemin: relance.fichierSauvegarde(run) }))
    .filter(({ chemin }) => chemin)
    .sort((a, b) => (b.run.jouee ?? 0) - (a.run.jouee ?? 0));

const dansLaBanque = () =>
  banque
    .boites()
    .flatMap((b) => b.places)
    .filter(Boolean);

/** PKHeX ne connaît ni les Pokémon d'un hack ni sa sauvegarde : elle est lue ici, avec les noms de la run. */
async function lireHack({ run, chemin }) {
  const illisible = { etat: "illisible" };
  try {
    const hack = banque.sauvegardeDe(run.jeu);
    const lue = hack.lire(fs.readFileSync(chemin));
    if (lue.etat !== "lue") return lue;
    const jeu = jeuxConnus().find(({ cle }) => cle === run.jeu);
    const famille = rom.famille(run.jeu);
    const fiche = await ficheDe(run);
    if (!fiche) return illisible;
    // Sans les noms des lieux, il ne manque que « Rencontre ».
    const zones = await fvx
      .lieux(jeu.chemin, famille, path.join(chemins.commun, `zones-${run.jeu}.json`))
      .catch(() => []);
    // Le joueur a pu renommer sa ROM.
    const { nom } = rom.TOUS.find(({ cle }) => cle === run.jeu);
    const decrire = (clair) =>
      clair && hack.decrire(clair, { cle: run.jeu, nom, fiche, zones, langue: langue() });
    return {
      ...lue,
      equipe: lue.equipe.map(decrire).filter(Boolean),
      boites: lue.boites.map((b) => ({ ...b, places: b.places.map(decrire) })),
    };
  } catch (erreur) {
    // Une sauvegarde abîmée ne doit pas empêcher de lire les autres.
    console.error("Banque :", run.id, erreur.message);
    return illisible;
  }
}

/** Seuls les Pokémon pas encore décrits passent par l'outil. */
async function completerLecture(toutes = []) {
  const sauvegardes = toutes.filter(({ run }) => !rom.aSaSauvegarde(run.jeu));
  if (langueLue !== langue()) ranges = new Map();
  langueLue = langue();
  // Un Pokémon de hack est rangé avec sa description : sa run peut disparaître, et ses noms avec elle.
  for (const { octets, vu } of dansLaBanque()) if (vu) ranges.set(octets, vu);
  const lues = new Map();
  for (const x of toutes) if (rom.aSaSauvegarde(x.run.jeu)) lues.set(x.run.id, await lireHack(x));
  const dansLOrdre = () => toutes.map(({ run }) => lues.get(run.id));
  const inconnus = dansLaBanque().filter((p) => !ranges.has(p.octets));
  if (!inconnus.length && !sauvegardes.length) return dansLOrdre();
  const reponse = await banque.interroger({
    langue: langue(),
    sauvegardes: sauvegardes.map(({ run, chemin }) => ({ id: run.id, chemin })),
    pokemon: inconnus.map((p, i) => ({ id: String(i), generation: p.generation, octets: p.octets })),
  });
  talents = reponse.talents;
  inconnus.forEach((p, i) => ranges.set(p.octets, reponse.pokemon[i]));
  sauvegardes.forEach(({ run }, i) => lues.set(run.id, reponse.sauvegardes[i]));
  return dansLOrdre();
}

const presents = ({ equipe, boites }) =>
  new Set([equipe, ...boites.map((boite) => boite.places)].flat().filter(Boolean).map(banque.identite));

const jeuxRecents = () =>
  jeuxConnus()
    .filter(({ cle }) => accepte(cle))
    .sort((a, b) => generation(rom.famille(b.cle)) - generation(rom.famille(a.cle)));

/** Les fonds de boîtes des jeux du joueur. La première lecture prend un instant par jeu. */
async function lireFonds() {
  const recents = jeuxRecents();
  await fondsBoites.preparer(recents);
  fonds = fondsBoites.lister(recents.map(({ cle }) => cle));
}

/** Le décor tel que la page l'affiche, ou null s'il vient d'un jeu dont on n'a pas les images. */
function decorDe(jeu, numero) {
  const trouve = fonds.find((f) => f.jeu === jeu)?.fonds[numero];
  return trouve ? { fond: `${jeu}/${numero}`, cadre: trouve.couleur } : null;
}

/** Ce que la run a changé, ou ce que le hack a changé s'il est joué tel quel. */
async function ficheDe(run) {
  if (run.options) return lireSansSouci(path.join(runs.dossier(run.id), "fiche.json"), null);
  const jeu = rom.estHack(run.jeu) && jeuxConnus().find(({ cle }) => cle === run.jeu);
  if (!jeu) return null;
  const famille = rom.famille(run.jeu);
  const origine = path.join(chemins.commun, `fiche-${famille}.json`);
  await fvx.ficheOrigine(jeu.chemin, famille, origine).catch(() => null);
  return lireSansSouci(origine, null);
}

async function ouvrir() {
  await lireFonds();
  const trouvees = sauvegardees();
  const lues = await completerLecture(trouvees);
  const fiches = new Map();
  for (const { run } of trouvees) fiches.set(run.id, await ficheDe(run));
  parties = new Map(
    trouvees
      .map(({ run }, i) => ({ run, sauvegarde: lues[i] }))
      .filter(({ sauvegarde }) => sauvegarde.etat === "lue")
      .map(({ run, sauvegarde }) => {
        return [run.id, { run, fiche: fiches.get(run.id), sauvegarde, presents: presents(sauvegarde) }];
      }),
  );
  return vue();
}

/**
 * Les jeux du joueur qui connaissent ce Pokémon : le sien d'abord, puis les plus récents. Un hack ne sert
 * que pour les siens.
 */
function jeuxDuPokemon(espece, cle) {
  const rang = (jeu) => (jeu.cle === cle ? Infinity : generation(jeu.famille));
  return jeuxConnus()
    .filter((jeu) => accepte(jeu.cle))
    .map((jeu) => ({ cle: jeu.cle, chemin: jeu.chemin, famille: rom.famille(jeu.cle) }))
    .filter((jeu) => (jeu.cle === cle || !rom.estHack(jeu.cle)) && espece <= dernierPokemon(jeu.famille))
    .sort((a, b) => rang(b) - rang(a));
}

/** Un Pokémon importé n'a pas de jeu : seule sa génération compte. */
const familleDe = (jeu, numero) =>
  jeu ? rom.famille(jeu) : Object.keys(GENERATION).find((famille) => GENERATION[famille] === numero);

/** Le jeu coupe les noms à sept lettres : la fiche d'un cadeau écrit celui du dresseur en entier. */
function signature(pokemon) {
  const cadeau = cadeaux.reconnaitre(pokemon);
  if (!cadeau) return null;
  return {
    dresseur: "Cartouche",
    cadeau: { version: cadeau.version, histoire: cadeau.histoire[langue()] },
  };
}

function montrer(pokemon, propre, jeu, chromatiques) {
  const vu = banque.decrire(pokemon, propre, {
    famille: familleDe(jeu, pokemon.generation),
    chromatiques,
    talents,
  });
  const monde = rom.estHack(jeu) ? jeu : null;
  const femelle = vu.sexe === "♀" ? 1 : 0;
  return {
    ...vu,
    monde,
    ...signature(pokemon),
    image: {
      jeu: jeuxDuPokemon(vu.espece, jeu)[0]?.cle ?? null,
      nom: `${vu.espece}-${vu.forme}-${femelle}-${vu.shiny ? 1 : 0}`,
    },
  };
}

/** La run est dans un salon Soul Link que le joueur n'a pas quitté. */
function enSoulLink(run) {
  if (!run.id) return false;
  const lien = lireSansSouci(path.join(runs.dossier(run.id), "soullink.json"), null);
  return !!lien?.code && !lien.quitte;
}

/** Un Pokémon qui n'est pas dans la banque. Lu seul : s'il est abîmé, le reste n'en souffre pas. */
async function apercu({ octets, generation: numero, propre, jeu, chromatiques }) {
  const reponse = await banque.interroger({
    langue: langue(),
    sauvegardes: [],
    pokemon: [{ id: "recu", generation: numero, octets }],
  });
  talents = reponse.talents;
  const lu = reponse.pokemon.recu;
  return lu && montrer(lu, propre, jeu, chromatiques);
}

/** Une run dont les règles interdisent les Pokémon venus d'ailleurs. */
function refusDeRecevoir(run) {
  if (runs.estIronmon(run.options)) return "Une run IronMon ne reçoit pas de Pokémon.";
  if (run.strict) return "Une run en mode strict ne reçoit pas de Pokémon.";
  if (enSoulLink(run)) return "Une run en Soul Link ne reçoit pas de Pokémon.";
  return null;
}

/** Les objets qui ouvrent un événement dans ce jeu, avec les Pokémon à y attraper. */
function objetsDe(jeu, { objets = [] }) {
  return objets.flatMap(({ numero, nom, possede }) => {
    const ouvre = objetsEvenement.decrire(jeu, numero);
    return ouvre
      ? [
          {
            numero,
            nom: nom.replace(/ \(.*\)$/, ""),
            possede,
            lieu: t(ouvre.lieu),
            pokemon: ouvre.pokemon.map(({ espece, nom: pokemon }) => ({
              nom: t(pokemon),
              image: { jeu: jeuxDuPokemon(espece, jeu)[0]?.cle ?? null, nom: `${espece}-0-0-0` },
            })),
          },
        ]
      : [];
  });
}

function vueDePartie({ run, fiche, sauvegarde }, connus) {
  const place = (pokemon) =>
    pokemon && {
      ...montrer(
        pokemon,
        banque.changements(pokemon, fiche, run.options),
        run.jeu,
        run.options?.chromatiques,
      ),
      garde: connus.has(pokemon.octets),
    };
  return {
    run: run.id,
    jeu: run.jeu,
    monde: rom.estHack(run.jeu) ? run.jeu : null,
    nom: runs.obtenir(run.id).nom,
    dresseur: sauvegarde.dresseur,
    generation: generation(rom.famille(run.jeu)),
    seuilShiny: seuilShiny(rom.famille(run.jeu), run.options?.chromatiques),
    refus: refusDeRecevoir(run) && t(refusDeRecevoir(run)),
    reprise: !!runs.obtenir(run.id).reprise,
    instantanees: runs.emplacements(runs.obtenir(run.id)).some(({ depassee }) => !depassee),
    objets: objetsDe(run.jeu, sauvegarde),
    equipe: sauvegarde.equipe.map(place),
    boites: sauvegarde.boites.map((b) => ({
      nom: b.nom,
      ...decorDe(run.jeu, b.fond),
      places: b.places.map(place),
    })),
  };
}

/** Avant la 1.17.0, un Pokémon envoyé restait aussi dans la banque : la partie où il est encore. */
function partieDe(pokemon, envoye) {
  const la = envoye && parties.get(envoye.run);
  return la?.presents.has(banque.identite(pokemon)) ? { run: la.run.id, jeu: la.run.jeu } : null;
}

function decorChoisi(fond = "") {
  const [jeu, numero] = fond.split("/");
  return jeu === "dessin" ? { fond } : decorDe(jeu, Number(numero));
}

function vueDeBanque() {
  return banque.boites().map((boite) => ({
    nom: boite.nom,
    ...decorChoisi(boite.fond),
    places: boite.places.map((range) => {
      const pokemon = range && ranges.get(range.octets);
      if (!pokemon) return null;
      return {
        ...montrer(pokemon, range.propre, range.jeu, range.chromatiques),
        venu: { jeu: range.jeu, run: range.nomRun, ami: range.ami, date: range.date },
        dans: partieDe(pokemon, range.envoye),
      };
    }),
  }));
}

function vue() {
  const connus = new Set(dansLaBanque().map((p) => p.octets));
  return {
    boites: vueDeBanque(),
    parties: [...parties.values()].map((p) => vueDePartie(p, connus)),
    fonds,
  };
}

function partie(id) {
  const trouvee = parties.get(id);
  if (!trouvee) throw new Souci("Cette run n'existe plus.");
  return trouvee;
}

/** Après un ajout dans la banque : seuls les nouveaux Pokémon sont lus. */
async function relire() {
  if (!fonds.length) await lireFonds();
  await completerLecture();
  return vue();
}

const notice = (espece, jeu) => pokedex.notice(jeuxDuPokemon(espece, jeu), espece, langue());

/** Un Pokémon d'une partie, avec ce qu'il faut pour le décrire quand elle n'existera plus. */
const pourLaBanque = ({ run, fiche }, pokemon) => ({
  octets: pokemon.octets,
  generation: pokemon.generation,
  jeu: run.jeu,
  run: run.id,
  nomRun: run.nom,
  date: Date.now(),
  chromatiques: run.options?.chromatiques,
  propre: banque.changements(pokemon, fiche, run.options),
  ...(rom.aSaSauvegarde(run.jeu) && { vu: pokemon }),
});

/** Un Pokémon dont l'échange a été coupé est peut-être déjà chez l'autre joueur. */
function refuserRetenu({ boite, place }) {
  const range = banque.boites()[boite]?.places[place];
  const echange = range && echanges.retenu(range.octets);
  if (echange) throw new Souci(t`Il attend la fin de ton échange avec ${echange.recu.ami}.`);
}

function relacher(ou) {
  refuserRetenu(ou);
  banque.relacher(ou);
}

/** Reste pareil toute sa vie, d'un jeu à l'autre. Null pour un Pokémon fabriqué sans numéro. */
const cleDe = ({ numero, numeroDresseur }) => (numero ? `${numero}-${numeroDresseur}` : null);

/** Les Pokémon de la banque et des parties. */
const clesPresentes = () =>
  new Set(
    [
      ...dansLaBanque().map(({ octets }) => ranges.get(octets)),
      ...[...parties.values()].flatMap(({ sauvegarde }) => [
        ...sauvegarde.equipe,
        ...sauvegarde.boites.flatMap(({ places }) => places),
      ]),
    ]
      .filter(Boolean)
      .map(cleDe),
  );

const puisVoir =
  (faire) =>
  (...args) => {
    faire(...args);
    return vue();
  };

module.exports = {
  ouvrir,
  vue,
  relire,
  apercu,
  partie,
  refusDeRecevoir,
  refuserRetenu,
  cleDe,
  clesPresentes,
  cleDansLaBanque: (octets) => (ranges.has(octets) ? cleDe(ranges.get(octets)) : null),
  jeuxDuPokemon,
  jeuxRecents,
  notice,
  pourLaBanque,
  deplacer: puisVoir(banque.deplacer),
  relacher: puisVoir(relacher),
  nommer: puisVoir(banque.nommer),
  decorer: puisVoir(banque.decorer),
};
