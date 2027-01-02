// Le Soul Link de la partie en cours : ce que la fiche lit part chez l'ami, et ce qui arrive de chez lui
// prévient le joueur. Les captures sont notées même sans salon : les règles Nuzlocke s'en servent.
const crypto = require("crypto");
const path = require("path");
const relais = require("../lib/relais.cjs");
const rom = require("../lib/rom.cjs");
const runs = require("../lib/runs.cjs");
const session = require("../lib/session.cjs");
const sl = require("../lib/soullink.cjs");
const suivi = require("../lib/suivi.cjs");
const { langue, t } = require("../lib/langue.cjs");
const { Souci, ecrire, lire } = require("../lib/util.cjs");
const commun = require("./commun.cjs");
const { pousser } = require("./etat.cjs");
const { dire, direATour } = require("./messages.cjs");

const ALERTE = 9000;
const RAPPEL = 3 * 60000;
const JOUR = 24 * 3600000;
const REPONSE = 1500;
/** Lectures hors combat, une par seconde, avant de toucher à l'équipe : le jeu la range après un combat. */
const CALME = 3;

/** { run, jeu, lien, cle, fil, enLigne, complet, donnees, noms, combat, rappel, calme, dits, sauvage, dite, statut, dit, reponse } */
let ici = null;
/** Heures des messages envoyés, toutes parties confondues : le relais compte par jour. */
let envois = [];

const fichier = (id) => path.join(runs.dossier(id), "soullink.json");
const garder = () => ecrire(fichier(ici.run), ici.lien);

function envoyer(bonjour = false) {
  if (!ici.fil) return;
  clearTimeout(ici.reponse);
  ici.dit = JSON.stringify(ici.statut);
  envois = [...envois.filter((x) => x > Date.now() - JOUR), Date.now()];
  ici.fil.envoyer(sl.emballer(ici.cle, sl.message(ici.lien, ici.jeu, bonjour, ici.statut)));
}

/** Plusieurs amis qui arrivent ensemble reçoivent une seule réponse. */
function repondre() {
  const moi = ici;
  clearTimeout(moi.reponse);
  moi.reponse = setTimeout(() => ici === moi && envoyer(), REPONSE);
}

/**
 * Le relais gratuit prend environ 250 messages par jour. Les captures et les morts partent tout de suite ;
 * le reste attend, et de plus en plus quand la journée avance.
 */
const patience = () => (envois.length < 120 ? 30000 : envois.length < 190 ? 120000 : 900000);

/** Ce que je fais en ce moment : le lieu, le combat et l'équipe. */
function suivre({ equipe, combat }, lue, sauvage) {
  if (!equipe.length) return;
  ici.lien.nom ||= sl.nettoyer(equipe.find((p) => !p.oeuf)?.dresseur);
  const adversaire = combat?.eux[Math.max(0, combat.eux.actif ?? 0)];
  ici.statut = {
    zone: lue.lieu ? suivi.zoneUnique(lue.lieu[2], lue.noms) : 0,
    badges: Array.isArray(lue.badges) ? lue.badges.filter(Boolean).length : null,
    combat: adversaire
      ? [adversaire.espece, adversaire.forme ?? 0, adversaire.niveau, sauvage ? 1 : 0]
      : null,
    equipe: equipe
      .filter((p) => !p.oeuf && p.stats)
      .map((p) => {
        const pv = combat?.moi.find((x) => x.pid === p.pid)?.pv ?? p.pv;
        return [p.espece, p.forme ?? 0, p.niveau, pv, p.stats[0]];
      }),
  };
  const attendu = envois.at(-1) + patience();
  if (ici.fil && ici.enLigne && JSON.stringify(ici.statut) !== ici.dit && !(Date.now() < attendu)) envoyer();
}

const nomAmi = (joueur) => ici.lien.amis[joueur]?.nom || t("ton ami");
const presents = (x) => x.amis.filter((a) => a.pokemon);
const majuscule = (x) => x[0].toUpperCase() + x.slice(1);

const nomDe = (p) => (ici.donnees && suivi.nomDe(p, ici.donnees)) || `n° ${p.espece}`;

/** Un Pokémon reçu par échange ou dans un œuf porte un numéro que la carte ne connaît pas. */
function nomZone(zone) {
  const nom = Object.values(ici.noms ?? {}).find((x) => x[2] === zone) ?? ici.lien.zones[zone];
  return nom?.[langue() === "en" ? 1 : 0] || t`Zone ${zone}`;
}

function alerter(x) {
  const mort = x.amis.find((a) => a.pokemon?.mort);
  const texte = t`${nomDe(mort.pokemon)} de ${nomAmi(mort.joueur)} est K.O. Son lien ${nomDe(x.moi)} est perdu : mets-le au PC.`;
  direATour(texte, ALERTE);
  // Le même dans la page : il y reste jusqu'à ce que le joueur le ferme.
  dire(texte, "erreur");
}

/** Annonce ce qui vient de changer par rapport à « avant », la liste des liens d'il y a un instant. */
function annoncer(avant, captures) {
  const maintenant = sl.paires(ici.lien);
  if (captures && ici.donnees) {
    // Un lien est nouveau quand mon Pokémon et celui d'un ami s'y retrouvent pour la première fois.
    const cles = (l) => l.flatMap((x) => (x.moi ? presents(x).map((a) => `${x.moi.pid}:${a.joueur}`) : []));
    const deja = new Set(cles(avant));
    const neufs = maintenant.filter((x) => cles([x]).some((c) => !deja.has(c)));
    for (const x of neufs.slice(0, 2)) {
      const noms = [nomDe(x.moi), ...presents(x).map((a) => nomDe(a.pokemon))];
      const dernier = noms.pop();
      direATour(t`Nouveau lien, ${nomZone(x.zone)} : ${noms.join(", ")} et ${dernier}`, 5000);
    }
    const attendus = (l) => l.flatMap((x) => (x.moi ? [] : presents(x).map((a) => ({ zone: x.zone, ...a }))));
    const cle = (x) => `${x.zone}:${x.joueur}`;
    const connus = new Set(attendus(avant).map(cle));
    const x = attendus(maintenant)
      .filter((y) => !connus.has(cle(y)))
      .pop();
    if (!neufs.length && x)
      direATour(
        t`${majuscule(nomAmi(x.joueur))} a attrapé ${nomDe(x.pokemon)}. À toi, ${nomZone(x.zone)} !`,
        5000,
      );
  }
  prevenir();
}

/** Tant que les noms du jeu ne sont pas lus, l'alerte attend. */
function prevenir() {
  if (!ici.donnees) return;
  const nouveaux = sl.aPrevenir(ici.lien);
  nouveaux.forEach(alerter);
  if (nouveaux.length) garder();
}

function recevoir(texte, ancien) {
  const recu = sl.dechiffrer(ici.cle, texte);
  if (!recu || recu.joueur === ici.lien.joueur) return;
  const avant = sl.paires(ici.lien);
  ici.complet = !sl.accueillir(ici.lien, recu, ancien);
  if (ici.complet) return pousser();
  // Ce qui attendait au relais peut être dépassé : on n'annonce qu'une fois tout lu.
  if (!ancien) {
    annoncer(avant, true);
    if (recu.bonjour) repondre();
  }
  garder();
  pousser();
}

/** Reprend le salon de la run, s'il y en a un. */
function ouvrir(id) {
  fermer();
  const run = runs.obtenir(id);
  const lien = sl.moderniser(lire(fichier(id), null) ?? { code: null, moi: [], prevenus: [], zones: {} });
  const salon = !!lien.code && !lien.quitte;
  const choisi = lien.nuzlocke !== undefined;
  lien.nuzlocke ??= sl.nuzlockeDOffice(run, salon);
  const moi = {
    run: id,
    jeu: rom.famille(run.jeu),
    lien,
    enLigne: false,
    calme: 0,
    dits: new Set(),
    statut: null,
  };
  ici = moi;
  if (!choisi) garder();
  if (!salon) return;
  const { sujet, cle } = sl.salon(lien.code);
  moi.cle = cle;
  moi.fil = relais.rejoindre(sujet, {
    recevoir: (texte, ancien) => ici === moi && recevoir(texte, ancien),
    surEtat: (oui) => {
      if (ici !== moi) return;
      moi.enLigne = oui;
      if (oui) {
        annoncer(sl.paires(lien), false);
        garder();
        envoyer(true);
      }
      pousser();
    },
  });
}

function fermer() {
  // L'ami voit que la partie est fermée.
  if (ici?.fil && (ici.lien.quitte || (ici.enLigne && ici.statut))) {
    ici.statut = null;
    envoyer();
  }
  clearTimeout(ici?.reponse);
  ici?.fil?.fermer();
  ici = null;
}

/** Appelé à chaque lecture de la mémoire. « lue » : la lecture en cours, avec les noms du jeu. */
function observer(run, { equipe, combat }, morts, lue, sauvage) {
  if (ici?.run !== run.id) return;
  Object.assign(ici, { donnees: lue.donnees, noms: lue.noms });
  prevenir();
  // Sans les noms de zones, deux numéros d'une même zone ne se rejoignent pas : on les attend.
  if (!lue.noms && !lue.sansNoms) return;
  croiser(combat, lue, sauvage);
  suivre({ equipe, combat }, lue, sauvage);
  const avant = sl.paires(ici.lien);
  const zoneDe = (p) => {
    const zone = suivi.zoneUnique(p.zone, lue.noms);
    if (lue.lieu && !Object.values(lue.noms ?? {}).some((x) => x[2] === zone))
      ici.lien.zones[zone] ??= lue.lieu;
    return zone;
  };
  const change = sl.noter(
    ici.lien,
    equipe,
    morts.map((p) => p.pid),
    run.tombes ?? [],
    zoneDe,
  );
  if (!ici.lien.sauvages) sl.accepterPresents(ici.lien);
  if (change) {
    annoncer(avant, true);
    garder();
    envoyer();
    pousser();
  }
  // À partir d'ici, un Pokémon jamais vu sauvage est un cadeau.
  ici.lien.sauvages ??= [];
  rappeler(equipe, !!combat);
  bloquer(equipe, !!combat, lue);
}

/** Nuzlocke : la première rencontre d'une zone est la seule qu'on peut garder. */
function croiser(combat, lue, sauvage) {
  // Deux lectures de suite : au tout début, le jeu n'a pas encore dit si c'est un dresseur.
  ici.sauvage = combat && sauvage ? (ici.sauvage ?? 0) + 1 : 0;
  if (ici.sauvage !== 2) return;
  const zone = lue.lieu ? suivi.zoneUnique(lue.lieu[2], lue.noms) : 0;
  // Sans Ball, le joueur ne pouvait rien capturer : la rencontre ne compte pas.
  const compte = !!lue.lecteur.balls?.() || ici.lien.moi.some((p) => ici.lien.sauvages?.includes(p.pid));
  const quoi = sl.croiser(ici.lien, zone, combat.eux, compte);
  garder();
  if (!quoi || !ici.lien.nuzlocke) return;
  if (quoi === "premier")
    direATour(t`Première rencontre, ${nomZone(zone)} : c'est la seule que tu peux capturer ici.`, 5000);
  else if (ici.dite !== zone) {
    // Une fois par passage dans la zone, pas à chaque combat.
    ici.dite = zone;
    direATour(t`${nomZone(zone)} est déjà jouée : une capture ici sera bloquée.`, 5000);
  }
}

/** Nuzlocke : garde à zéro les PV des Pokémon interdits, hors combat. */
function bloquer(equipe, enCombat, lue) {
  ici.calme = enCombat ? 0 : ici.calme + 1;
  // Les Balls ne se comptent que sur DS : ailleurs, une rencontre ne se juge pas.
  if (ici.calme < CALME || !lue.lecteur.balls) return;
  const interdits = sl.interdits(ici.lien);
  const debout = equipe.filter((p) => !p.oeuf && p.pv > 0);
  // Le jeu ne prévoit pas une équipe entière à zéro hors combat : il en faut un qui puisse se battre.
  if (debout.every((p) => interdits.has(p.pid))) return;
  for (const p of debout) {
    const raison = interdits.get(p.pid);
    if (!raison) continue;
    lue.lecteur.mettreKo(p);
    // Ce n'est pas un K.O. du joueur : il ne compte pas dans les morts.
    lue.m.vus.delete(p.pid);
    if (raison === "lien" || ici.dits.has(p.pid)) continue;
    ici.dits.add(p.pid);
    const zone = ici.lien.moi.find((x) => x.pid === p.pid).zone;
    direATour(
      raison === "zone"
        ? t`${nomDe(p)} est bloqué : ${nomZone(zone)} était déjà jouée.`
        : t`${nomDe(p)} est mort : il reste K.O.`,
      6000,
    );
  }
}

/** Au début d'un combat, si un Pokémon perdu est encore dans l'équipe. */
function rappeler(equipe, enCombat) {
  const commence = enCombat && !ici.combat;
  ici.combat = enCombat;
  if (!commence || Date.now() < (ici.rappel ?? 0)) return;
  const perdu = sl.condamnes(ici.lien).find((x) => equipe.some((p) => p.pid === x.moi.pid));
  if (!perdu) return;
  ici.rappel = Date.now() + RAPPEL;
  direATour(t`Rappel : le lien de ${nomDe(perdu.moi)} est mort. Ne l'envoie plus au combat.`, 5000);
}

/* ---- Ce que le joueur demande ---- */

function entrer(code) {
  const id = session.courante()?.run;
  if (!id) throw new Souci("Lance d'abord une partie.");
  const ancien = lire(fichier(id), null);
  // Le même code après être parti : le joueur retrouve sa place et ses liens.
  const lien =
    ancien?.code === code
      ? { ...ancien, quitte: false }
      : {
          code,
          joueur: crypto.randomBytes(6).toString("hex"),
          moi: ancien?.moi ?? [],
          amis: {},
          prevenus: [],
          pseudo: ancien?.pseudo,
          nom: ancien?.nom,
          zones: ancien?.zones ?? {},
        };
  lien.nuzlocke = ancien?.code ? ancien.nuzlocke : true;
  ecrire(fichier(id), lien);
  ouvrir(id);
}

const enCours = () => {
  if (!ici) throw new Souci("Lance d'abord une partie.");
  return ici;
};

function quitter() {
  const { run, lien } = enCours();
  // Sans les amis, leurs morts ne comptent plus. Elles reviennent de chez eux si le joueur revient.
  Object.assign(lien, { quitte: true, amis: {} });
  garder();
  ouvrir(run);
}

/** Libère la place d'un ami qui ne joue plus. S'il est encore là, il revient avec son prochain message. */
function retirer(joueur) {
  const { lien } = enCours();
  delete lien.amis[joueur];
  lien.retires = [...(lien.retires ?? []).filter((x) => x !== joueur), joueur].slice(-20);
  ici.complet = false;
  garder();
}

function nommer(pseudo) {
  enCours().lien.pseudo = sl.nettoyer(pseudo);
  garder();
  envoyer();
}

function reglerNuzlocke(oui) {
  enCours().lien.nuzlocke = !!oui;
  garder();
  envoyer();
}

/** Corrige une lecture : « mort », « ignore » ou « permis », pour un de mes Pokémon. */
function corriger(pid, quoi, oui) {
  const p = enCours().lien.moi.find((x) => x.pid === pid);
  if (!p || !["mort", "ignore", "permis"].includes(quoi))
    throw new Souci("Ce Pokémon n'est pas dans le salon.");
  const avant = sl.paires(ici.lien);
  p[quoi] = !!oui;
  ici.dits.delete(pid);
  annoncer(avant, false);
  garder();
  envoyer();
}

function voirStatut(x) {
  if (!x) return null;
  const { combat } = x;
  return {
    lieu: x.zone ? nomZone(x.zone) : "",
    badges: x.badges,
    combat: combat && { nom: nomDe(combat), niveau: combat.niveau, sauvage: combat.sauvage },
    equipe: x.equipe.map((p) => ({
      nom: nomDe(p),
      image: `${p.espece}-${p.forme}-0-0`,
      niveau: p.niveau,
      pv: p.pv,
      pvMax: p.pvMax,
    })),
  };
}

/** Ce que la page affiche. */
function vue() {
  if (!ici) return null;
  const { lien } = ici;
  const montrer = (p) =>
    p && {
      pid: p.pid,
      nom: nomDe(p),
      image: `${p.espece}-${p.forme}-0-0`,
      mort: !!p.mort,
      iv: p.genes === undefined ? null : sl.lireIv(p.genes),
    };
  const interdits = sl.interdits(lien);
  return {
    nuzlocke: !!lien.nuzlocke,
    bloquable: rom.consoleDe(runs.obtenir(ici.run).jeu) === "ds",
    bloques: lien.moi
      .filter((p) => interdits.has(p.pid))
      .map((p) => ({ ...montrer(p), zone: nomZone(p.zone), raison: interdits.get(p.pid) })),
    nom: lien.pseudo || lien.nom || "",
    amis: Object.entries(lien.amis).map(([joueur, a]) => ({
      joueur,
      nom: a.nom,
      vu: a.vu,
      autreJeu: a.jeu !== ici.jeu,
      statut: voirStatut(a.statut),
    })),
    places: sl.JOUEURS,
    code: ici.fil ? lien.code : null,
    enLigne: ici.enLigne,
    complet: !!ici.complet,
    paires: sl.paires(lien).map((x) => ({
      zone: nomZone(x.zone),
      moi: montrer(x.moi),
      // Dans le même ordre que « amis ».
      autres: x.amis.map((a) => montrer(a.pokemon)),
      jouee: !x.moi && !!lien.nuzlocke && !!lien.rencontres?.[x.zone],
    })),
    ignores: lien.moi.filter((p) => p.ignore).map((p) => ({ ...montrer(p), zone: nomZone(p.zone) })),
  };
}

commun.lien = vue;

module.exports = {
  ouvrir,
  fermer,
  observer,
  creer: () => entrer(sl.nouveauCode()),
  rejoindre: (code) => entrer(sl.lireCode(code)),
  quitter,
  corriger,
  reglerNuzlocke,
  nommer,
  retirer,
};
