// La fiche du Pokémon à côté du jeu : une lecture de la mémoire par seconde.
const path = require("path");
const fs = require("fs");
const runs = require("../lib/runs.cjs");
const rom = require("../lib/rom.cjs");
const chemins = require("../lib/chemins.cjs");
const fvx = require("../lib/fvx.cjs");
const suivi = require("../lib/suivi.cjs");
const session = require("../lib/session.cjs");
const objets = require("../lib/objets.cjs");
const langue = require("../lib/langue.cjs");
const { lire, ecrire } = require("../lib/util.cjs");
const { generation } = require("../lib/familles.cjs");
const { t } = require("../lib/langue.cjs");
const { jeu } = require("./jeux.cjs");
const { envoyerFiche, pousser } = require("./etat.cjs");
const { direEnJeu } = require("./messages.cjs");
const lien = require("./lien.cjs");
const succes = require("./succes.cjs");
const { soins } = require("./compteurs.cjs");
const { reglesDe, limiteDe, phraseLimite } = require("./defi.cjs");
const { bossBattus, confirmer } = require("../lib/badges.cjs");
const { FINALES } = require("../lib/boss.cjs");
const { finalesDuJournal } = require("../lib/succes.cjs");

/* ---- Fiche du Pokémon à côté du jeu ---- */
let lecture = null; // { pid, donnees, sur, m, dernier }

async function donneesDe(run) {
  const fichier = path.join(runs.dossier(run.id), "fiche.json");
  const famille = rom.famille(run.jeu);
  const dOrigine = path.join(chemins.commun, `fiche-${famille}.json`);
  const origine = () => fvx.ficheOrigine(jeu(run.jeu).chemin, famille, dOrigine);
  if (run.options && fs.existsSync(fichier)) {
    const donnees = lire(fichier, null);
    if (donnees && !donnees.finales) {
      // Une run d'avant les succès : son journal dit qui sont les derniers boss, sauf si les dresseurs
      // n'ont pas changé.
      const journal = path.join(runs.dossier(run.id), "journal-spoilers.log");
      const texte = fs.existsSync(journal) ? fs.readFileSync(journal, "utf8") : "";
      donnees.finales = finalesDuJournal(texte, donnees, FINALES[famille]);
      if (!donnees.finales && (await origine())) donnees.finales = lire(dOrigine, null)?.finales;
    }
    return { donnees, sur: true };
  }
  await origine();
  // Une run créée avant la 1.3.0 n'a pas sa fiche : on garde les noms, et on tait ce qui a pu changer.
  return { donnees: lire(dOrigine, null), sur: !run.options };
}

function montrerFiche(nouvelle) {
  const vue = suivi.decrire(nouvelle.vu, nouvelle.donnees, nouvelle.sur, nouvelle.m, nouvelle);
  const cle = JSON.stringify(vue);
  if (cle !== nouvelle.dernier) {
    nouvelle.dernier = cle;
    envoyerFiche(vue && { jeu: nouvelle.jeu, ...vue });
  }
}

/** Note du joueur sur une statistique de l'adversaire : rien, +, − puis =. Gardée pour toute la run. */
function marquer(espece, stat) {
  const rencontre = lecture?.rencontres?.[espece];
  if (!rencontre || ![0, 1, 2, 3, 4, 5].includes(stat)) return;
  rencontre.marques[stat] = (rencontre.marques[stat] + 1) % 4;
  ecrire(lecture.carnet, lecture.rencontres);
  montrerFiche(lecture);
}

function noter(espece, texte) {
  const rencontre = lecture?.rencontres?.[espece];
  if (!rencontre || typeof texte !== "string") return;
  rencontre.note = texte.trim().slice(0, 80);
  ecrire(lecture.carnet, lecture.rencontres);
  montrerFiche(lecture);
}

/**
 * Un badge de plus : le niveau à ne pas dépasser passe au boss suivant. Une correction faite à la main
 * reste.
 */
function suivreBadges(run, lue) {
  const gagnes = lue.badges.filter(Boolean).length;
  if (gagnes === (run.badges ?? 0)) return;
  runs.modifier(run.id, { badges: gagnes });
  const limite = limiteDe(run);
  const battus = bossBattus(lue.famille, lue.badges);
  if (gagnes < (run.badges ?? 0) || !limite || battus <= limite.rang) return;
  runs.modifier(run.id, { boss: Math.min(limite.total, battus) });
  pousser();
  direEnJeu(phraseLimite(limiteDe(runs.obtenir(run.id))));
}

/**
 * Survival : les soins comptent après le premier combat de dresseur, sans celui du rival. Une run
 * d'avant ce compteur a tout passé.
 */
const SOINS_COMPTES = 2;

async function lireFiche() {
  const courante = session.courante();
  if (!courante?.pret || courante.menu || courante.fin) return;
  if (lecture?.pid !== courante.pid) {
    const run = runs.obtenir(courante.run);
    lecture = {
      pid: courante.pid,
      m: suivi.nouvelle(),
      jeu: run.jeu,
      famille: rom.famille(run.jeu),
      dernier: "",
    };
    envoyerFiche(null);
    const memoire = await session.memoire(lecture.famille);
    if (!memoire) {
      lecture = null;
      return;
    }
    lecture.lecteur = memoire;
    const lue = lecture;
    const donnees = await donneesDe(run);
    let releve = null;
    try {
      releve =
        generation(lue.famille) < 6
          ? objets.deListe(donnees.donnees.objets, lue.famille)
          : objets.donnees(
              jeu(run.jeu).chemin,
              lue.famille,
              path.join(chemins.commun, `objets-${lue.famille}.json`),
            );
    } catch (erreur) {
      console.error("Objets :", erreur.message);
    }
    Object.assign(lue, donnees, {
      objets: releve,
      ironmon: run.options?.ironmon,
      chromatiques: run.options?.chromatiques,
      carnet: path.join(runs.dossier(run.id), "rencontres.json"),
      rencontres: lire(path.join(runs.dossier(run.id), "rencontres.json"), {}),
      carte: path.join(runs.dossier(run.id), "lieux.json"),
      lieux: lire(path.join(runs.dossier(run.id), "lieux.json"), {}),
    });
    // La fiche n'attend pas les noms de lieux.
    fvx
      .lieux(jeu(run.jeu).chemin, lue.famille, path.join(chemins.commun, `zones-${run.jeu}.json`))
      .then((noms) => (lue.noms = noms))
      .catch((e) => {
        lue.sansNoms = true;
        console.error("Lieux :", e.message);
      });
  }
  const enCours = lecture;
  if (!enCours?.donnees) return;
  const equipe = await enCours.lecteur.equipe(enCours.donnees);
  let combat = null;
  let sac = null;
  try {
    combat = await enCours.lecteur.combat(equipe, enCours.donnees);
  } catch {}
  try {
    if (equipe.length) sac = await enCours.lecteur.sac(!!combat);
  } catch {}
  try {
    // Un combat efface une partie de cette mémoire sur certains jeux : on garde la dernière lecture.
    if (equipe.length && !combat) confirmer(enCours, await enCours.lecteur.badges());
  } catch {}
  let sauvage = false;
  try {
    sauvage = !!combat && (await enCours.lecteur.sauvage());
    if (enCours.noms && equipe.length && !combat) {
      // Un nom sans lettre est une carte que le jeu ne nomme pas.
      const nom = enCours.noms[(await enCours.lecteur.lieu()) ?? -1];
      if (/\p{L}/u.test(nom?.[0] ?? "")) enCours.lieu = nom;
    }
  } catch {}
  if (session.courante()?.pid !== enCours.pid) return;
  const instant = { equipe, combat, sac };
  enCours.vu = instant;
  if (suivi.rencontrer(enCours.rencontres, combat, enCours.m)) ecrire(enCours.carnet, enCours.rencontres);
  suivi.noterCoup(combat, enCours.donnees, enCours.m);
  if (suivi.noterLieu(enCours.lieux, enCours.lieu?.[0], combat, sauvage, enCours.m))
    ecrire(enCours.carte, enCours.lieux);
  montrerFiche(enCours);
  const run = runs.obtenir(courante.run);
  if (enCours.badges) suivreBadges(run, enCours);
  noterMeneur(run, instant, enCours);
  succes.observer(enCours, run, instant, sauvage);
  // Une run perdue ne compte plus rien : le jeu soigne l'équipe tout seul après une défaite.
  if (suivi.contreDresseur(combat, sauvage, enCours.m))
    runs.modifier(run.id, { dresseurs: (run.dresseurs ?? SOINS_COMPTES) + 1 });
  const soigne = enCours.sur && suivi.soigne(instant, enCours.donnees, enCours.m);
  if (
    soigne &&
    enCours.ironmon === "survie" &&
    !run.finie &&
    (run.dresseurs ?? SOINS_COMPTES) >= SOINS_COMPTES
  )
    direEnJeu(soins(run.id, 1));
  if (run.definitif && !run.finie) await garderMorts(instant, run.tombes ?? [], enCours);
  const tombes = suivi.tombes(instant, enCours.m, run.tombes ?? []);
  lien.observer(run, instant, tombes, enCours, sauvage);
  if (tombes.length) {
    const total = (run.morts ?? 0) + tombes.length;
    const finie = suivi.fini(instant) && !!reglesDe(run);
    runs.modifier(run.id, {
      morts: total,
      tombes: [...(run.tombes ?? []), ...tombes.map(suivi.identite)],
      ...(finie ? { finie: true } : {}),
    });
    pousser();
    direEnJeu(
      finie
        ? "Run terminée"
        : t`${suivi.nomDe(tombes[0], enCours.donnees)} est K.O. ${langue.compter(total, "mort")}`,
    );
    if (finie)
      setTimeout(() => {
        if (session.courante()?.pid === enCours.pid) session.ouvrirMenu().catch(() => {});
      }, 3500);
  }
}

/** Morts définitives : un Centre Pokémon ou un Rappel ne relève personne. */
async function garderMorts(instant, morts, lue) {
  const { aTerre, tousMorts } = suivi.releves(instant, morts);
  for (const pokemon of aTerre) await lue.lecteur.mettreKo(pokemon);
  if (tousMorts && !lue.prevenu)
    direEnJeu("Toute ton équipe est morte. Prends d'autres Pokémon au PC.", 5000);
  lue.prevenu = tousMorts;
}

/** Pour les statistiques : le Pokémon de tête et son niveau, notés seulement quand ils changent. */
function noterMeneur(run, { equipe }, lue) {
  const meneur = equipe.find((x) => x.pv > 0 && !x.oeuf);
  if (!meneur || !run.options) return;
  const nom = suivi.ficheDe(lue.donnees, meneur)?.n;
  if (!nom || (run.meneur?.niveau === meneur.niveau && run.meneur.n[0] === nom[0])) return;
  runs.modifier(run.id, { meneur: { n: nom, niveau: meneur.niveau } });
}

/** Une lecture par seconde, jamais deux à la fois. */
async function tourFiche(pid) {
  while (session.courante()?.pid === pid) {
    try {
      await lireFiche();
    } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  if (!session.courante()) lecture = null;
}

const enCombat = () => !!lecture?.vu?.combat;

module.exports = { enCombat, marquer, noter, tourFiche };
