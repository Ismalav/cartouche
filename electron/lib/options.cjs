// Contrôle des options et traduction pour le moteur.
const { Souci } = require("./util.cjs");
const { t: dire } = require("./langue.cjs");
const catalogue = require("./catalogue.cjs");
const ironmon = require("./ironmon.json");
const { consoleDe, reglesDe } = require("./familles.cjs");

const HACKS = ["bb2", "bz", "el", "ie", "rp", "rr", "sg", "wt"];
const { TOUTES, active, conflits, completer, permis, remplie, startersChoisis } = catalogue;

function valider(choisies) {
  if (!choisies || typeof choisies !== "object" || Array.isArray(choisies))
    throw new Souci("Ce préréglage est illisible.");
  for (const option of TOUTES)
    if (Object.hasOwn(choisies, option.id) && !permis(option, choisies[option.id]))
      throw new Souci(dire`Le réglage « ${dire(option.nom)} » a une valeur invalide.`);
  return completer(choisies);
}

/**
 * Arguments de OutilCartouche : { fvx: réglages d'UPR FVX, cartouche: portes, dialogues et chromatiques
 * }.
 */
function traduire(choisies, famille) {
  const [souci] = conflits(choisies, famille);
  if (souci) throw new Souci(souci);
  const reglagesFvx = [];
  const reglagesCartouche = [];
  const machine = consoleDe(famille);
  for (const option of TOUTES) {
    if (!active(option, choisies, famille)) continue;
    const valeur = choisies[option.id];
    if (option.moteur === "regle" || option.moteur === "starter") continue;
    if (option.moteur === "cartouche") reglagesCartouche.push(`${option.id}=${valeur}`);
    else if (option.moteur === "tweak") {
      if (valeur) reglagesFvx.push(`tweak:${option.id}=true`);
    } else {
      reglagesFvx.push(`${option.id}=${valeur}`);
      if (option.actif && valeur) reglagesFvx.push(`${option.actif}=true`);
    }
  }
  const starters = startersChoisis(choisies, famille);
  if (starters.length) reglagesCartouche.push(`starters=${starters}`);
  // FVX ne relie que des Pokémon de même courbe d'expérience : sans courbe commune, il ne trouve parfois
  // aucune évolution.
  if (reglagesFvx.includes("EvolutionsMod=RANDOM")) reglagesFvx.push("StandardizeEXPCurves=true");
  // Le Pokémon que le professeur montre au début suit les autres. FVX ne sait le changer que dans X, Y
  // et les jeux DS et GBA.
  const hasard = ["RandomizeWildPokemon", "StartersMod"].some((k) => remplie(k, choisies, famille));
  if ((famille === "xy" || machine !== "3ds") && hasard) reglagesFvx.push("RandomizeIntroMon=true");
  // Des niveaux sauvages changés seuls : FVX recopierait la première saison sur les autres, puis échouerait
  // dans Noir 2 et Blanc 2.
  if (remplie("WildLevelModifier", choisies, famille) && !remplie("RandomizeWildPokemon", choisies, famille))
    reglagesFvx.push("UseTimeBasedEncounters=true");
  // Bien des boss de ces hacks ont un Méga : hors du mode « Au hasard », où c'est un réglage, leur pierre suit
  // toujours le nouveau Pokémon.
  if (
    ["bb2", "ie", "rr", "sg", "wt"].includes(famille) &&
    !["UNCHANGED", "RANDOM"].includes(choisies.TrainersMod) &&
    !remplie("TrainersUseLocalPokemon", choisies, famille)
  )
    reglagesFvx.push("SwapTrainerMegaEvos=true");
  // Une Méga attrapée ou reçue garde sa forme au rechargement ; une Méga-Évolution faite en combat
  // s'arrête toujours après le combat.
  if (machine === "3ds" && (hasard || remplie("StaticPokemonMod", choisies, famille)))
    reglagesFvx.push("tweak:RETAIN_ALT_FORMES=true");
  // Sur DS, cette aide n'existe que pour certaines cartouches : FVX l'ignore pour les autres, l'appli ne
  // la promet donc pas.
  // Le programme d'un hack n'est pas celui du jeu d'origine : l'aide y est inconnue. Blaze Black 2 Redux a
  // gardé cette partie telle quelle.
  if (machine === "ds" && (famille === "bz" || !HACKS.includes(famille)))
    reglagesFvx.push("tweak:FASTEST_TEXT=true");
  // Réglages officiels d'IronMon qui n'ont pas d'équivalent dans le catalogue.
  if (choisies.ironmon !== "non") {
    const m = ironmon.moteur[reglesDe(famille)];
    for (const [k, v] of Object.entries({ ...m.tous, ...m[choisies.ironmon] })) {
      // Un hack a déjà les attaques, les types et les statistiques récents : les remettre à la génération 6
      // les abîmerait.
      if (HACKS.includes(famille) && k.startsWith("Update")) continue;
      reglagesFvx.push(`${k}=${v}`);
    }
  }
  return { fvx: reglagesFvx, cartouche: reglagesCartouche };
}

module.exports = { ...catalogue, valider, traduire };
