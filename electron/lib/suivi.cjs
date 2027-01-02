// La fiche affichée à côté du jeu : relie ce qui est lu en mémoire aux données du jeu (types, attaques,
// évolutions).
// De l'adversaire, elle ne montre que ce qu'un joueur peut savoir : espèce, niveau, types, et les
// attaques déjà utilisées.
const { langue, t } = require("./langue.cjs");
const { decrire: decrireBadges } = require("./badges.cjs");
const { compter } = require("./objets.cjs");
const { alerte } = require("./interdits.cjs");
const compact = require("./compact.cjs");
const serre = require("./serre.cjs");
const { estGameBoy, generation } = require("./familles.cjs");

const TYPES = [
  "NORMAL",
  "FIRE",
  "WATER",
  "ELECTRIC",
  "GRASS",
  "ICE",
  "FIGHTING",
  "POISON",
  "GROUND",
  "FLYING",
  "PSYCHIC",
  "BUG",
  "ROCK",
  "GHOST",
  "DRAGON",
  "DARK",
  "STEEL",
  "FAIRY",
];

/**
 * Efficacité depuis la génération 6. Une ligne par type d'attaque, dans l'ordre de TYPES : 1 normal, 2
 * double, 5 moitié, 0 nul.
 */
const TABLE = [
  "111111111111501151",
  "155122111112515121",
  "121151112111215111",
  "112551110211115111",
  "152151152515215151",
  "155125112211112151",
  "211112151555205225",
  "111121155111551102",
  "121251121015211121",
  "111521211112511151",
  "111111221151111051",
  "152121551521151255",
  "121112515212111151",
  "011111111121121511",
  "111111111111112150",
  "111111511121121515",
  "155512111111211152",
  "151111251111112251",
];

const efficacite = (attaque, defense) =>
  defense.reduce(
    (n, d) => n * { 0: 0, 1: 1, 2: 2, 5: 0.5 }[TABLE[TYPES.indexOf(attaque)]?.[TYPES.indexOf(d)] ?? 1],
    1,
  );

/** La fiche répète le Spécial de la génération 1 à la place des deux d'aujourd'hui : il compte une fois. */
const total = (s, famille) => s.reduce((a, b) => a + b, 0) - (generation(famille) === 1 ? s[3] : 0);

/** La génération 1 : ces rencontres de types ont changé ensuite, et l'Acier, les Ténèbres, la Fée manquent. */
const DE_KANTO = { "POISON>BUG": 2, "BUG>POISON": 2, "GHOST>PSYCHIC": 0, "ICE>FIRE": 1 };
const PLUS_TARD = { DARK: 2, STEEL: 2, FAIRY: 6 };
const effetDeKanto = (attaque, defense) =>
  defense.reduce((n, d) => n * (DE_KANTO[`${attaque}>${d}`] ?? efficacite(attaque, [d])), 1);

/**
 * Avant la génération 6, l'Acier résistait aussi au Spectre et aux Ténèbres. Les réglages d'IronMon
 * mettent la table à jour, et plusieurs hacks GBA ont déjà celle des jeux récents.
 */
const ancienne = (famille, ironmon) =>
  generation(famille) < 6 && !["ie", "rr", "sg", "wt"].includes(famille) && (!ironmon || ironmon === "non");

/** Les jeux d'avant Noir et Blanc ne rangent pas ces formes parmi leurs espèces. */
const TYPES_DE_MORPHEO = { "351-1": ["FIRE"], "351-2": ["WATER"], "351-3": ["ICE"] };

/** Une forme prise au combat apprend les mêmes attaques que le Pokémon : le jeu ne les répète pas toujours. */
function ficheDe(donnees, { espece, forme = 0 }) {
  const base = donnees.especes[espece];
  const nom = `${espece}-${forme}`;
  const deLaForme = donnees.especes[nom];
  if (deLaForme) return deLaForme.a?.length ? deLaForme : { ...deLaForme, a: base?.a };
  return base && TYPES_DE_MORPHEO[nom] ? { ...base, t: TYPES_DE_MORPHEO[nom] } : base;
}

const efficaciteDe = (vieux) => (a, d) =>
  efficacite(a, d) * (vieux && (a === "GHOST" || a === "DARK") && d.includes("STEEL") ? 0.5 : 1);

/**
 * Nature : statistique montée puis baissée, dans l'ordre atk, def, vit, spa, spd du jeu ; rendu dans
 * l'ordre de la fiche.
 */
function nature(numero) {
  const ordre = [1, 2, 5, 3, 4];
  const haut = ordre[Math.floor(numero / 5)];
  const b = ordre[numero % 5];
  return haut === b ? null : { haut, bas: b };
}

/** En dessous de ce nombre, un Pokémon est shiny. « chromatiques » : le taux choisi pour la run. */
const seuilShiny = (famille, chromatiques) => {
  if (Number(chromatiques)) return 65536 / chromatiques;
  // Renegade Platinum et Blaze Black 2 Redux donnent un shiny sur 512.
  if (famille === "rp" || famille === "bz") return 128;
  // Inclement Emerald, un sur 1024.
  if (famille === "ie") return 64;
  if (famille === "sg") return compact.SEUIL_SHINY;
  if (famille === "wt") return serre.SEUIL_SHINY;
  return generation(famille) < 6 ? 8 : 16;
};

/** Mémoire d'une partie : qui est au combat, et qui est déjà tombé. */
const nouvelle = () => ({ actifs: [0, 0], signes: [[], []], vus: new Set(), absent: 0, croises: new Set() });

/**
 * Le jeu ne range pas « qui est sur le terrain » au même endroit : c'est le dernier dont les PV, les PP
 * ou les statistiques ont bougé, et jamais un Pokémon K.O.
 */
function surLeTerrain(memoire, camp, liste) {
  // Sur DS, le jeu dit lui-même qui est sur le terrain.
  if (liste.actif !== undefined) return (memoire.actifs[camp] = liste.actif);
  const avant = memoire.signes[camp];
  const signes = liste.map((p) => JSON.stringify([p.pv, p.boosts, p.attaques]));
  if (avant.length === signes.length)
    signes.forEach((x, i) => {
      if (x !== avant[i]) memoire.actifs[camp] = i;
    });
  else memoire.actifs[camp] = 0;
  memoire.signes[camp] = signes;
  if (!liste[memoire.actifs[camp]]?.pv) {
    const debout = liste.flatMap((p, i) => (p.pv > 0 ? [i] : []));
    // L'adversaire n'envoie pas toujours le suivant de sa liste : on attend de le voir agir, sauf s'il
    // n'en reste qu'un.
    if (debout.length === 1 || (camp === 0 && debout.length)) memoire.actifs[camp] = debout[0];
  }
  return memoire.actifs[camp];
}

/**
 * Ce que la run sait de chaque espèce adverse : { fois, niveau, avant, attaques, marques }. Rend vrai si
 * quelque chose a changé.
 */
function rencontrer(rencontres, combat, memoire) {
  // Quelques lectures vides de suite : le combat est bien fini.
  if (!combat) {
    if (++memoire.absent > 2) memoire.croises.clear();
    return false;
  }
  memoire.absent = 0;
  const i = surLeTerrain(memoire, 1, combat.eux);
  const adversaire = combat.eux[i];
  if (!adversaire) return false;
  const connu = (rencontres[adversaire.espece] ??= {
    fois: 0,
    niveau: null,
    avant: null,
    attaques: [],
    marques: [0, 0, 0, 0, 0, 0],
  });
  let change = false;
  if (!memoire.croises.has(i + ":" + adversaire.espece)) {
    memoire.croises.add(i + ":" + adversaire.espece);
    if (!adversaire.pid || adversaire.pid !== connu.pid || adversaire.niveau !== connu.niveau) {
      connu.fois++;
      connu.avant = connu.niveau;
      connu.niveau = adversaire.niveau;
      connu.pid = adversaire.pid;
    }
    connu.debut = [...connu.attaques];
    change = true;
  }
  for (const attaque of adversaire.attaques)
    if (attaque.pp < attaque.ppMax && !connu.attaques.includes(attaque.id)) {
      connu.attaques.unshift(attaque.id);
      change = true;
    }
  return change;
}

/**
 * La dernière attaque reçue et ce qu'elle a fait perdre. Une perte sans attaque (poison, météo) ne
 * compte pas.
 */
function noterCoup(combat, donnees, memoire) {
  if (!combat) {
    memoire.coup = null;
    memoire.suite = null;
    return;
  }
  const i = surLeTerrain(memoire, 0, combat.moi);
  const rangAdverse = surLeTerrain(memoire, 1, combat.eux);
  const adversaire = combat.eux[rangAdverse];
  const pvActuels = combat.moi[i]?.pv;
  const ppActuels = Object.fromEntries((adversaire?.attaques ?? []).map((a) => [a.id, a.pp]));
  const avant = memoire.suite;
  const suite = { i, j: rangAdverse, pv: pvActuels, pp: ppActuels, lancee: null };
  if (avant && avant.i === i && avant.j === rangAdverse) {
    const id = Object.keys(ppActuels).find((x) => ppActuels[x] < avant.pp[x]);
    suite.lancee = id && donnees.attaques[id]?.[3] !== "STATUS" ? id : id ? null : avant.lancee;
    if (pvActuels < avant.pv && suite.lancee) {
      memoire.coup = { id: suite.lancee, degats: avant.pv - pvActuels };
      suite.lancee = null;
    }
  } else if (avant && avant.i !== i) memoire.coup = null;
  memoire.suite = suite;
}

/** Vrai une seule fois par combat de dresseur, à la deuxième lecture d'accord. */
function contreDresseur(combat, sauvage, memoire) {
  memoire.dresseur = combat && !sauvage ? (memoire.dresseur ?? 0) + 1 : 0;
  return memoire.dresseur === 2;
}

/**
 * Note les Pokémon sauvages vus à chaque endroit : { lieu: { espèce: [niveaux] } }. Rend vrai si quelque
 * chose a changé.
 */
function noterLieu(lieux, nom, combat, sauvage, memoire) {
  // Au tout début d'un combat, le jeu peut encore montrer le dresseur du combat d'avant : on attend une
  // deuxième lecture.
  memoire.sauvage = combat && sauvage ? (memoire.sauvage ?? 0) + 1 : 0;
  if (!nom || memoire.sauvage < 2) return false;
  const adversaire = combat.eux[surLeTerrain(memoire, 1, combat.eux)];
  if (!adversaire) return false;
  const niveaux = ((lieux[nom] ??= {})[adversaire.espece] ??= []);
  if (niveaux.includes(adversaire.niveau)) return false;
  niveaux.push(adversaire.niveau);
  return true;
}

/**
 * Une même zone peut porter plusieurs numéros (un par bâtiment, parfois) : le plus petit sert pour tous.
 * « noms » : [français, anglais, numéro] pour chaque carte.
 */
function zoneUnique(zone, noms) {
  const cartes = Object.values(noms ?? {});
  const nom = cartes.find((x) => x[2] === zone)?.[0];
  return nom ? Math.min(...cartes.filter((x) => x[0] === nom).map((x) => x[2])) : zone;
}

/**
 * « donnees » : fiche.json de la run. « sur » : ces données décrivent bien cette run, et pas le jeu
 * d'origine.
 */
function decrire(
  { equipe, combat, sac },
  donnees,
  sur,
  memoire,
  { objets, rencontres = {}, famille, ironmon, chromatiques, badges = null, lieu = null, lieux = {} } = {},
) {
  const colonne = langue() === "en" ? 1 : 0;
  const nom = (p) => ficheDe(donnees, p)?.n[colonne] ?? `n° ${p.espece}`;
  const effet = generation(famille) === 1 ? effetDeKanto : efficaciteDe(ancienne(famille, ironmon));
  const attaque = (lue, contre) => {
    const infos = donnees.attaques[lue.id];
    return {
      nom: infos?.[colonne] ?? "?",
      type: sur ? infos?.[2] : null,
      genre: sur ? infos?.[3] : null,
      puissance: sur ? (infos?.[4] ?? 0) : 0,
      precision: sur ? (infos?.[5] ?? 0) : 0,
      pp: lue.pp,
      ppMax: lue.ppMax ?? (infos ? infos[6] + Math.floor((infos[6] * (lue.plus ?? 0)) / 5) : lue.pp),
      effet: sur && contre && infos && infos[3] !== "STATUS" ? effet(infos[2], contre) : null,
    };
  };
  const limite = seuilShiny(famille, chromatiques);
  const image = (p) => `${p.espece}-${p.forme ?? 0}-${p.femelle ? 1 : 0}-${p.eclat < limite ? 1 : 0}`;
  if (!combat) memoire.signes = [[], []];
  const i = combat
    ? surLeTerrain(memoire, 0, combat.moi)
    : Math.max(
        0,
        equipe.findIndex((p) => p.pv > 0 && !p.oeuf),
      );
  const pokemon = equipe[i];
  if (!pokemon) return null;
  const combattant = combat?.moi[i];
  const adversaire = combat?.eux[surLeTerrain(memoire, 1, combat.eux)];
  const visible = { ...pokemon, forme: combattant?.forme ?? pokemon.forme };
  const fiche = ficheDe(donnees, visible);
  const ficheHorsCombat = ficheDe(donnees, pokemon);
  const ficheAdverse = adversaire && ficheDe(donnees, adversaire);
  const apprend = (x, niveau) =>
    sur && x?.a
      ? {
          apprises: [x.a.filter((a) => a[0] <= niveau).length, x.a.length],
          prochaine:
            x.a
              .map((a) => a[0])
              .filter((n) => n > niveau)
              .sort((a, b) => a - b)[0] ?? null,
        }
      : { apprises: null, prochaine: null };
  const niveauxDe = (x) => (sur ? [...new Set((x?.a ?? []).map((a) => a[0]))].filter((n) => n > 1) : []);
  /** Les types qui font plus ou moins mal que la normale, du pire au plus inoffensif. */
  const defensesDe = (x) =>
    sur && x
      ? TYPES.filter(
          (a) =>
            generation(famille) >= (PLUS_TARD[a] ?? 1) ||
            (a === "FAIRY" && !estGameBoy(famille) && !ancienne(famille, ironmon)),
        )
          .map((a) => [a, effet(a, x.t)])
          .filter((d) => d[1] !== 1)
          .sort((a, b) => b[1] - a[1])
      : [];
  const evolue = (x) => (sur ? (x?.e ?? []).map(String).slice(0, 2) : []);
  const pvMax = combattant?.pvMax ?? pokemon.stats[0];
  const objet = combattant?.objet ?? pokemon.objet;
  const connu = adversaire && rencontres[adversaire.espece];
  // Attaques de l'adversaire : celles de ce combat, puis celles vues lors des rencontres passées.
  const servies = adversaire ? adversaire.attaques.filter((a) => a.pp < a.ppMax) : [];
  const anciennes = (connu?.debut ?? [])
    .filter((id) => !servies.some((a) => a.id === id))
    .slice(0, 4 - servies.length);
  const sexe = (x) => (x.femelle === undefined || x.sansSexe ? null : x.femelle ? "♀" : "♂");
  return {
    badges: badges && decrireBadges(famille, badges).map((b) => ({ ...b, nom: b.nom && t(b.nom) })),
    lieu: lieu && {
      nom: lieu[colonne],
      vus: Object.entries(lieux[lieu[0]] ?? {}).map(([espece, niveaux]) => ({
        image: `${espece}-0-0-0`,
        nom: nom({ espece }),
        niveaux: [Math.min(...niveaux), Math.max(...niveaux)],
      })),
    },
    coup: memoire.coup
      ? { nom: donnees.attaques[memoire.coup.id]?.[colonne] ?? "?", degats: memoire.coup.degats }
      : null,
    equipe: equipe
      .filter((x) => !x.oeuf)
      .map((x) => {
        const place = equipe.indexOf(x);
        return {
          image: image({ ...x, forme: combat?.moi[place]?.forme ?? x.forme }),
          nom: nom(x),
          niveau: combat?.moi[place]?.niveau ?? x.niveau,
          pv: combat?.moi[place]?.pv ?? x.pv,
          pvMax: combat?.moi[place]?.pvMax ?? x.stats[0],
          actif: place === i,
        };
      }),
    moi: {
      sexe: sexe(pokemon),
      image: image(visible),
      nom: nom(pokemon),
      niveau: combattant?.niveau ?? pokemon.niveau,
      pv: combattant?.pv ?? pokemon.pv,
      pvMax,
      types: sur ? (fiche?.t ?? []) : [],
      talent: donnees.talents[combattant?.talent ?? pokemon.talent]?.[colonne] ?? "",
      stats: combattant?.stats ?? [pvMax, ...pokemon.stats.slice(1)],
      base: sur && fiche ? fiche.s : null,
      total: sur && fiche ? total(fiche.s, famille) : null,
      nature: nature(pokemon.nature),
      boosts: combattant?.boosts ?? null,
      attaques: (combattant?.attaques ?? pokemon.attaques).map((a) => attaque(a, ficheAdverse?.t)),
      evolution: evolue(fiche),
      niveaux: niveauxDe(fiche),
      defenses: defensesDe(fiche),
      ...apprend(fiche, combattant?.niveau ?? pokemon.niveau),
      alerte:
        sur && ficheHorsCombat
          ? alerte({
              famille,
              niveau: ironmon,
              talent: pokemon.talent,
              nomTalent: donnees.talents[pokemon.talent]?.[colonne] ?? "",
              total: total(ficheHorsCombat.s, famille),
              evolue: !!ficheHorsCombat.e?.length,
            })
          : null,
      objet: objet ? (objets?.objets[objet]?.[colonne] ?? null) : null,
      natureNom: objets?.natures[pokemon.nature]?.[colonne] ?? null,
      soins: sac && objets ? compter(sac, objets.soins, pvMax) : null,
    },
    ennemi: adversaire
      ? {
          image: image(adversaire),
          nom: nom(adversaire),
          niveau: adversaire.niveau,
          types: sur ? (ficheAdverse?.t ?? []) : [],
          total: sur && ficheAdverse ? total(ficheAdverse.s, famille) : null,
          boosts: adversaire.boosts,
          espece: adversaire.espece,
          evolution: evolue(ficheAdverse),
          niveaux: niveauxDe(ficheAdverse),
          defenses: defensesDe(ficheAdverse),
          equipe: combat.eux.map((x) => x.pv > 0),
          vues: (connu?.attaques ?? []).map((id) => donnees.attaques[id]?.[colonne]).filter(Boolean),
          ...apprend(ficheAdverse, adversaire.niveau),
          fois: connu?.fois ?? 1,
          avant: connu?.avant ?? null,
          sexe: sexe(adversaire),
          note: connu?.note ?? "",
          marques: connu?.marques ?? [0, 0, 0, 0, 0, 0],
          attaques: [
            ...servies.map((a) => ({ ...attaque(a, sur ? fiche?.t : null), ancienne: false })),
            ...anciennes.map((id) => {
              const infos = donnees.attaques[id];
              return {
                ...attaque({ id, pp: infos?.[6] ?? 0, ppMax: infos?.[6] ?? 0 }, sur ? fiche?.t : null),
                ancienne: true,
              };
            }),
          ],
        }
      : null,
  };
}

const nomDe = (p, donnees) => ficheDe(donnees, p)?.n[langue() === "en" ? 1 : 0] ?? "";

const MUNJA = 292;
/** Munja naît avec le même numéro que Ninjask : sans ça, la mort de l'un serait celle de l'autre. */
const identite = ({ espece, pid }) => (espece === MUNJA ? `${pid}-munja` : pid);

/**
 * Les morts qu'un soin a relevés. Jamais toute l'équipe : sans personne debout, le jeu ne sait plus mener
 * un combat.
 */
function releves({ equipe, combat }, morts) {
  if (combat) return { aTerre: [], tousMorts: false };
  const debout = equipe.filter((p) => !p.oeuf && p.pv > 0);
  const aTerre = debout.filter((p) => morts.includes(identite(p)));
  const tousMorts = debout.length > 0 && aTerre.length === debout.length;
  return { aTerre: tousMorts ? [] : aTerre, tousMorts };
}

/**
 * Les Pokémon tombés depuis le dernier passage, une seule fois chacun. « deja » : ceux déjà comptés dans
 * la run.
 */
function tombes({ equipe, combat }, memoire, deja) {
  const tombees = [];
  equipe.forEach((pokemon, i) => {
    if (pokemon.oeuf) return;
    const pv = combat?.moi[i]?.pv ?? pokemon.pv;
    const qui = identite(pokemon);
    if (pv > 0) memoire.vus.add(qui);
    else if (memoire.vus.has(qui) && !deja.includes(qui)) {
      memoire.vus.delete(qui);
      tombees.push(pokemon);
    }
  });
  return tombees;
}

/**
 * Vrai quand toute l'équipe retrouve d'un coup tous ses PV et tous ses PP, hors combat : un Centre
 * Pokémon, ou quelqu'un qui soigne pareil. Une Potion ne rend pas les PP.
 */
function soigne({ equipe, combat }, donnees, memoire) {
  if (combat) return false; // l'équipe n'est remise à jour qu'à la fin du combat
  const valides = equipe.filter((p) => !p.oeuf);
  const pp = (attaque) => {
    const d = donnees.attaques[attaque.id];
    return d ? d[6] + Math.floor((d[6] * attaque.plus) / 5) : attaque.pp;
  };
  const plein =
    valides.length > 0 && valides.every((p) => p.pv === p.stats[0] && p.attaques.every((a) => a.pp >= pp(a)));
  const manque = valides.some((p) => p.attaques.some((a) => a.pp < pp(a)));
  const qui = JSON.stringify(valides.map((p) => [p.pid, p.attaques.map((a) => [a.id, a.plus])]));
  const oui = plein && !!memoire.sante?.manque && memoire.sante.qui === qui;
  memoire.sante = { manque, qui };
  return oui;
}

const fini = ({ equipe, combat }) => {
  const l = equipe.filter((p) => !p.oeuf);
  return l.length > 0 && l.every((p) => (combat?.moi[equipe.indexOf(p)]?.pv ?? p.pv) === 0);
};

module.exports = {
  TYPES,
  TABLE,
  efficacite,
  efficaciteDe,
  effetDeKanto,
  ficheDe,
  ancienne,
  nature,
  nouvelle,
  seuilShiny,
  rencontrer,
  noterCoup,
  contreDresseur,
  noterLieu,
  zoneUnique,
  decrire,
  nomDe,
  identite,
  releves,
  tombes,
  soigne,
  fini,
};
