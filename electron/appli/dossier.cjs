// Recherche des jeux dans un dossier, ajout d'une ROM et lecture de ses images.
const fs = require("fs");
const path = require("path");
const dossiers = require("../lib/dossier.cjs");
const chemins = require("../lib/chemins.cjs");
const runs = require("../lib/runs.cjs");
const visuels = require("../lib/visuels.cjs");
const rom = require("../lib/rom.cjs");
const outils = require("../lib/outils.cjs");
const fvx = require("../lib/fvx.cjs");
const session = require("../lib/session.cjs");
const modeles = require("../lib/modeles.cjs");
const { t } = require("../lib/langue.cjs");
const { ecrire, Souci } = require("../lib/util.cjs");
const { travail } = require("./messages.cjs");
const { leDossier, jeux, jeuxConnus, fDossier } = require("./jeux.cjs");
const { pousser } = require("./etat.cjs");
const commun = require("./commun.cjs");

let dernierReleve = null;
let enVerification = false;

const memeRom = (a, b) => a.empreinte === b.empreinte && a.taille === b.taille;
const enJeuLibre = (x) => (rom.estLibre(x.cle) ? x : rom.enLibre(x, rom.consoleDe(x.cle)));

/** « seul » : au démarrage, sans rien afficher tant qu'il n'y a pas de nouveau jeu. */
async function lireDossier(chemin, seul = false) {
  const releve = await dossiers.releve(chemin);
  const trouve = seul
    ? await dossiers.parcourir(chemin)
    : await travail(t("Recherche de tes jeux dans le dossier"), () => dossiers.parcourir(chemin));
  const d = leDossier();
  const retires = seul ? d.retires : [];
  const doubles = new Set(seul ? d.doubles : []);
  const soucis = [...trouve.soucis];
  for (const trouvee of trouve.roms) {
    if (retires.includes(trouvee.cle) || retires.includes(enJeuLibre(trouvee).cle)) continue;
    const connu = jeux().find((x) => memeRom(x, trouvee));
    if (connu && fs.existsSync(connu.chemin)) continue;
    // Le même fichier, seulement déplacé : inutile de tout relire.
    if (connu) {
      ecrire(
        chemins.jeux,
        jeux().map((x) =>
          x.cle === connu.cle ? { ...x, chemin: trouvee.chemin, modifie: trouvee.modifie } : x,
        ),
      );
      pousser();
      continue;
    }
    if (doubles.has(trouvee.empreinte) && occupantDe(trouvee)) continue;
    try {
      const { double } = await ajouterRom(trouvee.chemin, { remplacer: false });
      if (double) doubles.add(trouvee.empreinte);
    } catch (erreur) {
      soucis.push({
        fichier: path.relative(chemin, trouvee.chemin),
        texte: erreur instanceof Souci ? erreur.message : t("Impossible de lire ce fichier."),
      });
    }
  }
  ecrire(fDossier, { chemin, autres: trouve.autres, retires, doubles: [...doubles] });
  dernierReleve = releve;
  trouve.autres.forEach(visuels.faireLogos);
  pousser();
  const noms = {};
  for (const x of jeux())
    if (trouve.roms.some((r) => memeRom(r, x))) (noms[rom.consoleDe(x.cle)] ??= []).push(t(x.nom));
  for (const x of trouve.autres) (noms[x.console] ??= []).push(t(x.nom));
  return {
    bilan: {
      trouves: dossiers.CONSOLES.filter(([c]) => noms[c]?.length).map(([console]) => ({
        console,
        noms: noms[console],
      })),
      soucis,
      doubles: trouve.doubles + doubles.size,
      ignores: trouve.ignores,
      archives: trouve.archives,
    },
  };
}

const avecHeros = (j) => (rom.consoleDe(j.cle) !== "3ds" ? { ...j, heros: visuels.HEROS[j.cle] } : j);

/** L'autre ROM déjà ajoutée pour ce jeu, si son fichier est toujours là. */
const occupantDe = (analyse) =>
  jeux().find((x) => x.cle === analyse.cle && !memeRom(x, analyse) && fs.existsSync(x.chemin));

/**
 * Un hack garde souvent le code de l'original. S'il est illisible pour le randomizer, ou si la place est
 * prise, il devient un jeu libre au lieu de remplacer l'autre.
 */
async function examiner(analyse) {
  if (analyse.libre) return analyse;
  try {
    const verdict = await fvx.verifier(analyse.chemin);
    if (!verdict.intacte && occupantDe(analyse)) return enJeuLibre(analyse);
    return { ...analyse, ...verdict };
  } catch (erreur) {
    if (erreur.inconnu) return enJeuLibre(analyse);
    throw erreur;
  }
}

/** Le jeu d'origine arrive après un hack : le hack lui rend sa place, sauf s'il a déjà des parties. */
function rendreLaPlace(occupant) {
  if (occupant.intacte || runs.lister().some((r) => r.jeu === occupant.cle)) return false;
  visuels.oublier(occupant.cle);
  ecrire(
    chemins.jeux,
    jeux().map((x) => (x.cle === occupant.cle ? enJeuLibre(x) : x)),
  );
  return true;
}

/** « remplacer » : le joueur a choisi ce fichier lui-même, il passe devant celui d'avant. */
async function ajouterRom(fichier, { remplacer = true } = {}) {
  if (fs.statSync(fichier, { throwIfNoEntry: false })?.isDirectory()) return lireDossier(fichier);
  const analyse = rom.analyser(fichier);
  return travail(t`Vérification de ${t(analyse.nom)}`, async (avance) => {
    await outils.installer(avance, rom.consoleDe(analyse.cle));
    avance({ texte: t`Lecture complète de ${t(analyse.nom)}`, part: null });
    const trouve = await examiner(analyse);
    const occupant = occupantDe(trouve);
    if (occupant && !rendreLaPlace(occupant) && !remplacer) return { double: true };
    if (!trouve.libre) {
      avance({ texte: t`Lecture des images de ${t(trouve.nom)}`, part: null });
      await fvx.visuels(avecHeros(trouve), visuels.dossier);
      visuels.faireLogos({ ...trouve, console: rom.consoleDe(trouve.cle) });
    }
    ecrire(chemins.jeux, [...jeux().filter((j) => j.cle !== trouve.cle), { ...trouve, ajoute: Date.now() }]);
    return { nom: t(trouve.nom), intacte: trouve.intacte, libre: !!trouve.libre, versions: trouve.versions };
  });
}

/** Au démarrage : images des jeux ajoutés par une ancienne version, puis nouveaux jeux du dossier. */
async function rattraperVisuels() {
  if (
    [...jeuxConnus().map((j) => ({ ...j, console: rom.consoleDe(j.cle) })), ...leDossier().autres]
      .map(visuels.faireLogos)
      .some(Boolean)
  )
    pousser();
  for (const ancien of jeuxConnus())
    if (!visuels.faits(ancien.cle) && outils.outils.fvx.pret() && fs.existsSync(ancien.chemin))
      await travail(t`Lecture des images de ${t(ancien.nom)}`, () =>
        fvx.visuels(avecHeros(ancien), visuels.dossier),
      );
  const { chemin } = leDossier();
  if (chemin && fs.existsSync(chemin) && !commun.tache && !session.courante())
    await lireDossier(chemin, true);
}

/** De retour sur Cartouche : le dossier n'est relu que si un jeu y a été ajouté, changé ou enlevé. */
async function verifierDossier() {
  const libre = () => !commun.tache && !session.courante() && !commun.enchaine;
  const { chemin } = leDossier();
  if (!chemin || dernierReleve === null || enVerification || !libre()) return;
  enVerification = true;
  try {
    const releve = await dossiers.releve(chemin);
    if (releve !== dernierReleve && libre()) await lireDossier(chemin, true);
  } catch (erreur) {
    // Disque débranché : rien ne change, on regardera au prochain retour.
    if (!(erreur instanceof Souci)) console.error("Dossier de jeux :", erreur.message);
  } finally {
    enVerification = false;
  }
}

/** Les jeux qui ont les modèles 3D : lui-même s'il est sur 3DS, sinon ceux du joueur, le plus récent d'abord. */
function sourcesDe(unJeu) {
  const enTroisD = (x) => rom.consoleDe(x.cle) === "3ds";
  const sources = enTroisD(unJeu)
    ? [unJeu]
    : jeuxConnus()
        .filter((x) => enTroisD(x) && fs.existsSync(x.chemin))
        .sort((a, b) => rom.ordre(b.cle) - rom.ordre(a.cle));
  return sources.map((x) => [x, rom.famille(x.cle)]);
}

/** Image d'un Pokémon. */
function imageDe(unJeu, nom) {
  const sources = sourcesDe(unJeu);
  if (rom.consoleDe(unJeu.cle) === "3ds") return modeles.image(visuels.dossier, ...sources[0], nom);
  return modeles.imageDs(visuels.dossier, unJeu, nom, sources);
}

/** Le même, avec son animation d'attente. */
const animationDe = (unJeu, nom) => modeles.animation(sourcesDe(unJeu), nom);

module.exports = { lireDossier, ajouterRom, rattraperVisuels, verifierDossier, animationDe, imageDe };
