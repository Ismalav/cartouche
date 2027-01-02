// Règles du catalogue d'options, partagées par le moteur et par l'interface. Aucune dépendance à Node ici.
// Un identifiant sans « moteur » est le nom exact du réglage dans la classe Settings d'UPR FVX.
// « pour » : familles de jeux concernées (familles.cjs). Sans « pour », l'option existe partout, sauf
// dans les familles et les générations de « sans ».
const { categories, prereglages, conflits: CONFLITS } = require("./catalogue.json");
const { prereglages: officiels } = require("./ironmon.json");
const { dernierPokemon, generation, reglesDe } = require("./familles.cjs");
const TOUTES = categories.flatMap((c) => c.options.map((o) => ({ ...o, pour: o.pour ?? c.pour })));
const parId = new Map(TOUTES.map((o) => [o.id, o]));
const defaut = (o) => (o.type === "choix" ? o.choix[0][0] : o.defaut);
const DEFAUTS = Object.fromEntries(TOUTES.map((o) => [o.id, defaut(o)]));

const PREREGLAGES = Object.fromEntries(
  Object.entries(prereglages).map(([k, v]) => [k, { ...DEFAUTS, ...v }]),
);

/**
 * Les quatre niveaux d'IronMon, avec les réglages officiels de chaque jeu. Ultra-Soleil et Ultra-Lune
 * suivent ceux de Soleil et Lune. IronMon commence à la génération 3.
 */
const IRONMON = { standard: "Standard", ultimate: "Ultimate", kaizo: "Kaizo", survie: "Survival" };

const reglesIronmon = (famille) => {
  const officiel = officiels[reglesDe(famille)];
  if (!officiel) return [];
  return Object.keys(IRONMON).map((niveau) => ({
    id: `ironmon-${niveau}`,
    niveau,
    nom: `IronMon ${IRONMON[niveau]}`,
    options: completer({ ...DEFAUTS, ...officiel.tous, ...officiel[niveau], ironmon: niveau, strict: true }),
  }));
};

const existe = (o, famille) =>
  (!o.pour || o.pour.includes(famille)) &&
  !o.sans?.some((exclue) => exclue === famille || exclue === generation(famille));

/** Un préréglage les active partout, même dans un jeu qui a déjà les siennes et ne les propose pas. */
const avecLimites = (options, famille) => !!options?.limites && existe(parId.get("limites"), famille);

/**
 * Catégories et options d'un jeu. Un choix peut porter un second nom pour les jeux d'avant Alola, qui
 * n'ont pas d'îles.
 */
const pourJeu = (famille) =>
  categories
    .map((categorie) => ({
      ...categorie,
      options: categorie.options
        .map((o) => parId.get(o.id))
        .filter((o) => existe(o, famille))
        .map((option) =>
          option.choix
            ? {
                ...option,
                choix: option.choix.map(([v, n, n6]) => [v, n6 && generation(famille) < 7 ? n6 : n]),
              }
            : option,
        ),
    }))
    .filter((c) => c.options.length);

const permis = (option, valeur) =>
  option.type === "choix"
    ? option.choix.some(([x]) => x === valeur)
    : option.type === "oui"
      ? typeof valeur === "boolean"
      : Number.isInteger(valeur) && valeur >= option.min && valeur <= option.max;

/**
 * Complète avec les valeurs par défaut et oublie ce qui n'existe plus : un préréglage reste utilisable
 * d'une version à l'autre.
 */
const completer = (choisies) =>
  Object.fromEntries(
    TOUTES.map((d) => [
      d.id,
      Object.hasOwn(choisies, d.id) && permis(d, choisies[d.id]) ? choisies[d.id] : defaut(d),
    ]),
  );

/** Les règles IronMon changent toute la run : un préréglage ne les impose pas à un jeu qui n'en a pas. */
const sansAbsentes = (choisies, famille) =>
  existe(parId.get("ironmon"), famille) ? choisies : { ...choisies, ironmon: DEFAUTS.ironmon };

/**
 * Une option ne compte que si elle existe dans ce jeu, si celle dont elle dépend est active (« si ») et
 * si rien ne la contredit (« sauf »).
 */
const active = (d, o, famille) =>
  existe(d, famille) && (!d.si || remplie(d.si, o, famille)) && !d.sauf?.some((s) => remplie(s, o, famille));

/** « Option » (activée) ou « Option=VALEUR ». */
function remplie(si, choisies, famille) {
  const [id, attendue] = si.split("=");
  const p = parId.get(id);
  return (
    active(p, choisies, famille) &&
    (attendue ? choisies[id] === attendue : p.type === "oui" ? choisies[id] : choisies[id] !== defaut(p))
  );
}

/**
 * Associations que FVX ne supporte pas (il plante ou tourne sans fin) : l'appli les refuse avant de
 * commencer.
 */
const conflits = (o, famille) => [
  ...CONFLITS.filter((c) => c.si.every((s) => remplie(s, o, famille))).map((c) => c.texte),
  ...(startersChoisis(o, famille).some((numero) => numero > dernierPokemon(famille))
    ? ["Un de tes starters n'existe pas dans ce jeu. Choisis-en un autre."]
    : []),
];

/** Les numéros des starters choisis par le joueur : 0 pour une place au hasard, -1 pour celui d'origine. */
const startersChoisis = (choisies, famille) =>
  TOUTES.filter((o) => o.moteur === "starter" && active(o, choisies, famille)).map((o) => choisies[o.id]);

module.exports = {
  IRONMON,
  reglesIronmon,
  sansAbsentes,
  TOUTES,
  DEFAUTS,
  PREREGLAGES,
  defaut,
  pourJeu,
  avecLimites,
  permis,
  completer,
  active,
  remplie,
  conflits,
  startersChoisis,
};
