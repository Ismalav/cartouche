// Rassemble pour la page la banque et les Pokémon de chaque partie sauvegardée.
const path = require("path");
const banque = require("../lib/banque.cjs");
const cadeaux = require("../lib/cadeaux.cjs");
const echanges = require("../lib/echanges.cjs");
const fondsBoites = require("../lib/fonds-boites.cjs");
const { GENERATION, dernierPokemon, generation } = require("../lib/familles.cjs");
const { langue, t } = require("../lib/langue.cjs");
const pokedex = require("../lib/pokedex.cjs");
const relance = require("../lib/relance.cjs");
const rom = require("../lib/rom.cjs");
const runs = require("../lib/runs.cjs");
const { seuilShiny } = require("../lib/suivi.cjs");
const { Souci, lireSansSouci } = require("../lib/util.cjs");
const { jeux } = require("./jeux.cjs");

/** Lu à l'ouverture de la page : aucun jeu ne tourne pendant qu'elle est affichée. */
let parties = new Map(); // run → { run, fiche, sauvegarde, presents }
let ranges = new Map(); // octets → description
let talents = [];
let fonds = []; // [{ jeu, fonds }], les plus nets d'abord
let langueLue = "";

/** Les runs dont la partie existe encore, la dernière jouée d'abord. */
const sauvegardees = () =>
  runs
    .lister()
    .filter((run) => !run.allegee && jeux().some((jeu) => jeu.cle === run.jeu))
    .map((run) => ({ run, chemin: relance.fichierSauvegarde(run) }))
    .filter(({ chemin }) => chemin)
    .sort((a, b) => (b.run.jouee ?? 0) - (a.run.jouee ?? 0));

const dansLaBanque = () =>
  banque
    .boites()
    .flatMap((b) => b.places)
    .filter(Boolean);

/** Seuls les Pokémon pas encore décrits passent par l'outil. */
async function completerLecture(sauvegardes = []) {
  if (langueLue !== langue()) ranges = new Map();
  langueLue = langue();
  const inconnus = dansLaBanque().filter((p) => !ranges.has(p.octets));
  if (!inconnus.length && !sauvegardes.length) return [];
  const reponse = await banque.interroger({
    langue: langue(),
    sauvegardes: sauvegardes.map(({ run, chemin }) => ({ id: run.id, chemin })),
    pokemon: inconnus.map((p, i) => ({ id: String(i), generation: p.generation, octets: p.octets })),
  });
  talents = reponse.talents;
  inconnus.forEach((p, i) => ranges.set(p.octets, reponse.pokemon[i]));
  return reponse.sauvegardes;
}

const presents = ({ equipe, boites }) =>
  new Set([equipe, ...boites.map((boite) => boite.places)].flat().filter(Boolean).map(banque.identite));

/** Les fonds de boîtes des jeux du joueur. La première lecture prend un instant par jeu. */
async function lireFonds() {
  const recents = [...jeux()].sort((a, b) => generation(rom.famille(b.cle)) - generation(rom.famille(a.cle)));
  await fondsBoites.preparer(recents);
  fonds = fondsBoites.lister(recents.map(({ cle }) => cle));
}

/** Le décor tel que la page l'affiche, ou null s'il vient d'un jeu dont on n'a pas les images. */
function decorDe(jeu, numero) {
  const trouve = fonds.find((f) => f.jeu === jeu)?.fonds[numero];
  return trouve ? { fond: `${jeu}/${numero}`, cadre: trouve.couleur } : null;
}

async function ouvrir() {
  await lireFonds();
  const trouvees = sauvegardees();
  const lues = await completerLecture(trouvees);
  parties = new Map(
    trouvees
      .map(({ run }, i) => ({ run, sauvegarde: lues[i] }))
      .filter(({ sauvegarde }) => sauvegarde.etat === "lue")
      .map(({ run, sauvegarde }) => {
        const fiche = run.options ? lireSansSouci(path.join(runs.dossier(run.id), "fiche.json"), null) : null;
        return [run.id, { run, fiche, sauvegarde, presents: presents(sauvegarde) }];
      }),
  );
  return vue();
}

/** Les jeux du joueur qui connaissent ce Pokémon : le sien d'abord, puis les plus récents. */
function jeuxDuPokemon(espece, cle) {
  const rang = (jeu) => (jeu.cle === cle ? Infinity : generation(jeu.famille));
  return jeux()
    .map((jeu) => ({ cle: jeu.cle, chemin: jeu.chemin, famille: rom.famille(jeu.cle) }))
    .filter((jeu) => espece <= dernierPokemon(jeu.famille))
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
  const femelle = vu.sexe === "♀" ? 1 : 0;
  return {
    ...vu,
    ...signature(pokemon),
    image: {
      jeu: jeuxDuPokemon(vu.espece, jeu)[0]?.cle ?? null,
      nom: `${vu.espece}-${vu.forme}-${femelle}-${vu.shiny ? 1 : 0}`,
    },
  };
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
  return null;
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
    nom: runs.obtenir(run.id).nom,
    dresseur: sauvegarde.dresseur,
    generation: generation(rom.famille(run.jeu)),
    seuilShiny: seuilShiny(rom.famille(run.jeu), run.options?.chromatiques),
    refus: refusDeRecevoir(run) && t(refusDeRecevoir(run)),
    reprise: !!runs.obtenir(run.id).reprise,
    instantanees: runs.emplacements(runs.obtenir(run.id)).some(({ depassee }) => !depassee),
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
  notice,
  pourLaBanque,
  deplacer: puisVoir(banque.deplacer),
  relacher: puisVoir(relacher),
  nommer: puisVoir(banque.nommer),
  decorer: puisVoir(banque.decorer),
};
