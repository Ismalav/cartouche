// Une run = un dossier complet et autonome : mod, sauvegardes du jeu, états, réglages, seed et journal.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const chemins = require("./chemins.cjs");
const { consoleDe } = require("./rom.cjs");
const { Souci, lire, lireSansSouci, ecrire, horodatage } = require("./util.cjs");

const dossier = (id) => {
  if (!/^[a-z0-9-]+$/.test(id || "")) throw new Souci("Cette run n'existe pas.");
  return path.join(chemins.runs, id);
};

const fiche = (id) => path.join(dossier(id), "run.json");
const dossierUser = (id) => path.join(dossier(id), "user");
const dossierMod = (id, titre) => path.join(dossierUser(id), "load", "mods", titre);

/** Un état d'Azahar, de melonDS ou de mGBA. */
const ETATS = { "3ds": "cst", ds: "mln", gba: "mga", gbc: "mga", gb: "mga" };
const fichierEtat = (run, emplacement) =>
  path.join(
    dossierUser(run.id),
    "states",
    `${run.titre}.${String(emplacement).padStart(2, "0")}.${ETATS[consoleDe(run.jeu)]}`,
  );

const dossierEtats = (id) => path.join(dossier(id), "emplacements");

function obtenir(id) {
  const run = lire(fiche(id), null);
  if (!run) throw new Souci("Cette run n'existe plus.");
  return run;
}

const enregistrer = (run) => {
  ecrire(fiche(run.id), run);
  return run;
};

const modifier = (id, champs) => enregistrer({ ...obtenir(id), ...champs });

function lister() {
  if (!fs.existsSync(chemins.runs)) return [];
  return fs
    .readdirSync(chemins.runs)
    .map((d) => lireSansSouci(path.join(chemins.runs, d, "run.json"), null))
    .filter(Boolean)
    .sort((a, b) => b.creee - a.creee);
}

function numeroSuivant(cleJeu) {
  const fichier = path.join(chemins.base, "compteurs.json");
  const compteurs = lire(fichier, {});
  compteurs[cleJeu] = (compteurs[cleJeu] || 0) + 1;
  ecrire(fichier, compteurs);
  return compteurs[cleJeu];
}

const nouvelId = (cleJeu, n) =>
  `${cleJeu}-${String(n).padStart(3, "0")}-${crypto.randomBytes(3).toString("hex")}`;

/** Empreinte du mod : liste, taille et contenu de chaque fichier. */
function empreinteMod(id, titre) {
  const racine = dossierMod(id, titre);
  const empreinte = crypto.createHash("sha256");
  const bloc = Buffer.allocUnsafe(1 << 20);
  if (!fs.existsSync(racine)) return "origine";
  for (const fichier of fs
    .readdirSync(racine, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => path.join(e.parentPath, e.name))
    .sort()) {
    empreinte.update(path.relative(racine, fichier));
    // Par morceaux : certains fichiers pèsent 480 Mo.
    const descripteur = fs.openSync(fichier, "r");
    try {
      for (let n; (n = fs.readSync(descripteur, bloc)) > 0;) empreinte.update(bloc.subarray(0, n));
    } finally {
      fs.closeSync(descripteur);
    }
  }
  return empreinte.digest("hex");
}

/* ---- Emplacements ---- 0 = rapide, 1 à 9 = manuels, 10 = reprise automatique. */
const RAPIDE = 0;
const REPRISE = 10;
const metaEtat = (id, n) => path.join(dossierEtats(id), `${n}.json`);
const imageEtat = (id, n) => path.join(dossierEtats(id), `${n}.png`);

/** D'avant un passage par la banque : la charger doublerait un Pokémon, ou en ferait disparaître un. */
const estDepassee = (run, infos) => infos.date < (run.passage ?? 0);

function emplacements(run) {
  const trouves = [];
  for (let emplacement = 0; emplacement <= REPRISE; emplacement++) {
    const infos = lireSansSouci(metaEtat(run.id, emplacement), null);
    if (infos && fs.existsSync(fichierEtat(run, emplacement)))
      trouves.push({
        ...infos,
        n: emplacement,
        image: fs.existsSync(imageEtat(run.id, emplacement)),
        depassee: estDepassee(run, infos),
      });
  }
  return trouves;
}

/** Vrai si « Continuer » peut reprendre où le joueur a quitté : le fichier a pu disparaître entre-temps. */
const reprisePresente = (run) =>
  !!run.reprise && fs.existsSync(metaEtat(run.id, REPRISE)) && fs.existsSync(fichierEtat(run, REPRISE));

/** Un état ne se relit que dans l'émulateur qui l'a fait. « moteur » absent : celui d'origine. */
const estDuMoteur = (run, emplacement, moteur) =>
  lireSansSouci(metaEtat(run.id, emplacement), null)?.moteur === moteur;

/** L'emplacement de la dernière sauvegarde faite par le joueur dans Cartouche, ou null. */
function derniereSauvegarde(run, moteur) {
  const siennes = emplacements(run).filter(
    (x) => x.n !== REPRISE && !x.depassee && estDuMoteur(run, x.n, moteur),
  );
  return siennes.toSorted((a, b) => b.date - a.date)[0]?.n ?? null;
}

/** Refuse tout état qui ne vient pas exactement de cette run et de ce mod. */
function verifierEtat(run, emplacement) {
  const infos = lire(metaEtat(run.id, emplacement), null);
  if (!infos || !fs.existsSync(fichierEtat(run, emplacement))) throw new Souci("Cet emplacement est vide.");
  if (infos.run !== run.id || infos.mod !== run.mod)
    throw new Souci("Cette sauvegarde vient d'une autre version randomisée. Elle n'a pas été chargée.");
  if (estDepassee(run, infos))
    throw new Souci(
      "Cette sauvegarde date d'avant ton passage par la banque. Elle ne peut plus être chargée.",
    );
  return infos;
}

function noterEtat(run, emplacement, png, moteur) {
  fs.mkdirSync(dossierEtats(run.id), { recursive: true });
  if (png) fs.writeFileSync(imageEtat(run.id, emplacement), png);
  else fs.rmSync(imageEtat(run.id, emplacement), { force: true });
  ecrire(metaEtat(run.id, emplacement), {
    run: run.id,
    mod: run.mod,
    moteur,
    date: Date.now(),
    temps: run.temps,
  });
}

/**
 * Un nom vide rend le nom d'origine. Une nouvelle sauvegarde au même endroit repart sans nom : l'ancien
 * ne voudrait plus rien dire.
 */
const NOM_MAX = 40;
const nomPropre = (nom) =>
  String(nom ?? "")
    .trim()
    .slice(0, NOM_MAX);

function renommerEtat(run, emplacement, nom) {
  const infos = lire(metaEtat(run.id, emplacement), null);
  if (!infos) throw new Souci("Cet emplacement est vide.");
  ecrire(metaEtat(run.id, emplacement), {
    ...infos,
    nom:
      String(nom ?? "")
        .trim()
        .slice(0, 40) || undefined,
  });
}

const SUPPRIMES_GARDES = 3;

function supprimerEtat(run, emplacement) {
  const vers = path.join(dossier(run.id), "supprimes", `${horodatage()}_${emplacement}`);
  fs.mkdirSync(vers, { recursive: true });
  for (const f of [
    fichierEtat(run, emplacement),
    metaEtat(run.id, emplacement),
    imageEtat(run.id, emplacement),
  ])
    if (fs.existsSync(f)) fs.renameSync(f, path.join(vers, path.basename(f)));
  if (emplacement === REPRISE) modifier(run.id, { reprise: false });
  const tous = path.dirname(vers);
  for (const d of fs.readdirSync(tous).sort().slice(0, -SUPPRIMES_GARDES))
    fs.rmSync(path.join(tous, d), { recursive: true, force: true });
}

/* ---- Copies de sécurité ---- */
const COPIES_GARDEES = 10;

/** Copie les sauvegardes d'une run avant d'en commencer une autre. La run elle-même reste en place. */
function copier(run) {
  const vers = path.join(chemins.copies, `${horodatage()}_${run.id}`);
  for (const [source, cible] of [
    [path.join(dossierUser(run.id), "sdmc"), "sdmc"],
    [path.join(dossierUser(run.id), "saves"), "saves"],
    [path.join(dossierUser(run.id), "states"), "states"],
    [dossierEtats(run.id), "emplacements"],
    [fiche(run.id), "run.json"],
  ])
    if (fs.existsSync(source)) fs.cpSync(source, path.join(vers, cible), { recursive: true });
  ecrire(path.join(vers, "copie.json"), { type: "sauvegardes", run: run.id, date: Date.now() });
  const auto = fs
    .readdirSync(chemins.copies)
    .filter((d) => lireSansSouci(path.join(chemins.copies, d, "copie.json"), {}).type === "sauvegardes")
    .sort();
  for (const d of auto.slice(0, -COPIES_GARDEES))
    fs.rmSync(path.join(chemins.copies, d), { recursive: true, force: true });
}

/**
 * Efface la partie d'une run terminée (environ 500 Mo) et garde de quoi remplir les statistiques.
 * Le dossier des effets graphiques est un lien vers un dossier commun : on retire le lien, jamais son contenu.
 */
function alleger(run) {
  const user = dossierUser(run.id);
  const effets = path.join(user, "shaders");
  if (fs.lstatSync(effets, { throwIfNoEntry: false })?.isSymbolicLink()) fs.unlinkSync(effets);
  for (const d of [user, dossierEtats(run.id), path.join(dossier(run.id), "supprimes")])
    fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  modifier(run.id, { allegee: true, reprise: false });
}

const estIronmon = (options) => !!options?.ironmon && options.ironmon !== "non";

/**
 * Une run IronMon s'efface quand elle est perdue ou remplacée par une autre. Renommée ou gardée exprès,
 * elle reste.
 */
const estEphemere = (r) => estIronmon(r.options) && !r.allegee && !r.gardee && r.nom === `Run ${r.numero}`;

/** Les runs perdues ou abandonnées d'un jeu, dont il ne faut garder que les statistiques. */
const aAlleger = (cle, liste = lister()) =>
  liste.filter((r) => r.jeu === cle && estEphemere(r) && (r.finie || r.abandonnee));

/** Supprimer = déplacer la run entière dans les copies. Rien n'est effacé. */
function supprimer(id) {
  const run = obtenir(id);
  const nom = `${horodatage()}_${id}`;
  const vers = path.join(chemins.copies, nom);
  fs.mkdirSync(chemins.copies, { recursive: true });
  try {
    fs.renameSync(dossier(id), vers);
  } catch {
    throw new Souci("La run est utilisée par un autre programme. Ferme le jeu et réessaie.");
  }
  ecrire(path.join(vers, "copie.json"), {
    type: "run",
    run: id,
    nom: run.nom,
    jeu: run.jeu,
    date: Date.now(),
  });
}

function supprimees() {
  if (!fs.existsSync(chemins.copies)) return [];
  return fs
    .readdirSync(chemins.copies)
    .map((d) => ({ ...lireSansSouci(path.join(chemins.copies, d, "copie.json"), {}), dossier: d }))
    .filter((c) => c.type === "run")
    .reverse();
}

/** Efface pour de bon les runs déjà supprimées. C'est la seule action de l'appli qui efface une partie. */
const viderSupprimees = () => {
  for (const c of supprimees())
    fs.rmSync(path.join(chemins.copies, c.dossier), { recursive: true, force: true });
};

function restaurer(nom) {
  const copie = supprimees().find((x) => x.dossier === nom);
  if (!copie) throw new Souci("Cette copie n'existe plus.");
  if (fs.existsSync(dossier(copie.run))) throw new Souci("Cette run existe déjà.");
  fs.mkdirSync(chemins.runs, { recursive: true });
  fs.renameSync(path.join(chemins.copies, nom), dossier(copie.run));
  fs.rmSync(path.join(dossier(copie.run), "copie.json"), { force: true });
}

module.exports = {
  RAPIDE,
  REPRISE,
  dossier,
  dossierUser,
  dossierMod,
  fichierEtat,
  obtenir,
  enregistrer,
  modifier,
  lister,
  numeroSuivant,
  nouvelId,
  empreinteMod,
  alleger,
  aAlleger,
  estEphemere,
  estIronmon,
  emplacements,
  reprisePresente,
  estDuMoteur,
  derniereSauvegarde,
  verifierEtat,
  noterEtat,
  nomPropre,
  renommerEtat,
  supprimerEtat,
  imageEtat,
  copier,
  supprimer,
  supprimees,
  viderSupprimees,
  restaurer,
};
