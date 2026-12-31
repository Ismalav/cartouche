// Recherche des jeux dans un dossier, ajout d'une ROM et lecture de ses images.
const fs = require("fs");
const path = require("path");
const dossiers = require("../lib/dossier.cjs");
const chemins = require("../lib/chemins.cjs");
const visuels = require("../lib/visuels.cjs");
const rom = require("../lib/rom.cjs");
const outils = require("../lib/outils.cjs");
const fvx = require("../lib/fvx.cjs");
const session = require("../lib/session.cjs");
const modeles = require("../lib/modeles.cjs");
const { t } = require("../lib/langue.cjs");
const { ecrire, Souci } = require("../lib/util.cjs");
const { travail } = require("./messages.cjs");
const { leDossier, jeux, fDossier } = require("./jeux.cjs");
const { pousser } = require("./etat.cjs");
const commun = require("./commun.cjs");

let dernierReleve = null;
let enVerification = false;

/** « seul » : au démarrage, sans rien afficher tant qu'il n'y a pas de nouveau jeu. */
async function lireDossier(chemin, seul = false) {
  const releve = await dossiers.releve(chemin);
  const trouve = seul
    ? await dossiers.parcourir(chemin)
    : await travail(t("Recherche de tes jeux dans le dossier"), () => dossiers.parcourir(chemin));
  const d = leDossier();
  const retires = seul ? d.retires : [];
  const soucis = [...trouve.soucis];
  for (const trouvee of trouve.roms) {
    const connu = jeux().find((x) => x.cle === trouvee.cle);
    if ((connu && fs.existsSync(connu.chemin)) || retires.includes(trouvee.cle)) continue;
    // Le même fichier, seulement déplacé : inutile de tout relire.
    if (connu?.empreinte === trouvee.empreinte && connu.taille === trouvee.taille) {
      ecrire(
        chemins.jeux,
        jeux().map((x) =>
          x.cle === trouvee.cle ? { ...x, chemin: trouvee.chemin, modifie: trouvee.modifie } : x,
        ),
      );
      pousser();
      continue;
    }
    try {
      await ajouterRom(trouvee.chemin);
    } catch (erreur) {
      soucis.push({
        fichier: path.relative(chemin, trouvee.chemin),
        texte: erreur instanceof Souci ? erreur.message : t("Impossible de lire ce fichier."),
      });
    }
  }
  ecrire(fDossier, { chemin, autres: trouve.autres, retires });
  dernierReleve = releve;
  trouve.autres.forEach(visuels.faireLogos);
  pousser();
  const presents = new Set(jeux().map((j) => j.cle));
  const noms = {};
  for (const r of trouve.roms) if (presents.has(r.cle)) (noms[rom.consoleDe(r.cle)] ??= []).push(t(r.nom));
  for (const x of trouve.autres) (noms[x.console] ??= []).push(t(x.nom));
  return {
    bilan: {
      trouves: dossiers.CONSOLES.filter(([c]) => noms[c]?.length).map(([console]) => ({
        console,
        noms: noms[console],
      })),
      soucis,
      doubles: trouve.doubles,
      ignores: trouve.ignores,
      archives: trouve.archives,
    },
  };
}

const avecHeros = (j) => (rom.consoleDe(j.cle) !== "3ds" ? { ...j, heros: visuels.HEROS[j.cle] } : j);

async function ajouterRom(fichier) {
  if (fs.statSync(fichier, { throwIfNoEntry: false })?.isDirectory()) return lireDossier(fichier);
  const analyse = rom.analyser(fichier);
  return travail(t`Vérification de ${t(analyse.nom)}`, async (avance) => {
    await outils.installer(avance, rom.consoleDe(analyse.cle));
    avance({ texte: t`Lecture complète de ${t(analyse.nom)}`, part: null });
    const verdict = await fvx.verifier(analyse.chemin);
    avance({ texte: t`Lecture des images de ${t(analyse.nom)}`, part: null });
    await fvx.visuels(avecHeros(analyse), visuels.dossier);
    visuels.faireLogos({ ...analyse, console: rom.consoleDe(analyse.cle) });
    ecrire(chemins.jeux, [
      ...jeux().filter((j) => j.cle !== analyse.cle),
      { ...analyse, ...verdict, ajoute: Date.now() },
    ]);
    return { nom: t(analyse.nom), intacte: verdict.intacte };
  });
}

/** Au démarrage : images des jeux ajoutés par une ancienne version, puis nouveaux jeux du dossier. */
async function rattraperVisuels() {
  if (
    [...jeux().map((j) => ({ ...j, console: rom.consoleDe(j.cle) })), ...leDossier().autres]
      .map(visuels.faireLogos)
      .some(Boolean)
  )
    pousser();
  for (const ancien of jeux())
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
    : jeux()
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
