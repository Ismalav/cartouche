// Cartouche dans son AppImage : un seul fichier, monté dans un dossier le temps de la partie.
const fs = require("fs");
const path = require("path");
const { Souci } = require("../util.cjs");

/** Ce que l'AppImage ajoute devant pour elle-même. */
const LISTES = ["PATH", "LD_LIBRARY_PATH", "XDG_DATA_DIRS", "GSETTINGS_SCHEMA_DIR"];

/** L'environnement du joueur : les émulateurs et Java prendraient sinon les bibliothèques de Cartouche. */
function sansAppImage(env) {
  const propre = { ...env };
  if (!env.APPDIR) return propre;
  for (const nom of LISTES) {
    const reste = (env[nom] ?? "")
      .split(":")
      .filter((x) => x && x !== env.APPDIR && !x.startsWith(env.APPDIR + "/"));
    if (reste.length) propre[nom] = reste.join(":");
    else delete propre[nom];
  }
  return propre;
}

/** À appeler au démarrage : tout ce que Cartouche lance ensuite en hérite. */
function assainir() {
  const propre = sansAppImage(process.env);
  for (const nom of LISTES)
    if (nom in propre) process.env[nom] = propre[nom];
    else delete process.env[nom];
}

/**
 * Met la nouvelle version à la place de l'ancienne, d'un seul geste : une coupure laisse l'une ou
 * l'autre, jamais un fichier à moitié écrit. Son nom ne change pas, pour les raccourcis du joueur.
 */
function remplacer(nouvelle, cible) {
  const voisine = path.join(path.dirname(cible), `.${path.basename(cible)}.maj`);
  try {
    fs.copyFileSync(nouvelle, voisine);
    fs.chmodSync(voisine, 0o755);
    fs.renameSync(voisine, cible);
  } catch (erreur) {
    fs.rmSync(voisine, { force: true });
    console.error(erreur);
    throw new Souci(
      "Cartouche n'a pas pu remplacer son fichier. Télécharge la mise à jour sur sa page GitHub.",
    );
  }
}

/** De quoi rouvrir l'AppImage une fois ce programme fermé : [commande, paramètres, environnement]. */
function relance(cible, pid) {
  const { APPDIR: _a, APPIMAGE: _i, ARGV0: _v, OWD: _o, ...env } = process.env;
  // Les descripteurs 3 à 9 viennent de l'ancienne AppImage : gardés ouverts, elle resterait montée.
  const lacher = [3, 4, 5, 6, 7, 8, 9].map((n) => `${n}>&-`).join(" ");
  const attente = `exec ${lacher}; while kill -0 "$1" 2>/dev/null; do sleep 0.2; done; exec "$2"`;
  return ["/bin/sh", ["-c", attente, "cartouche", String(pid), cible], env];
}

module.exports = { sansAppImage, assainir, remplacer, relance };
