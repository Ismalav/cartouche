// Ce que macOS note quand un programme s'arrête d'un coup : un rapport .ips par arrêt.
const fs = require("fs");
const os = require("os");
const path = require("path");

const DOSSIER = path.join(os.homedir(), "Library", "Logs", "DiagnosticReports");

/** Un rapport : une ligne de résumé, puis le détail. Seuls des noms en sortent, jamais un chemin. */
function lireRapport(texte) {
  const detail = JSON.parse(texte.slice(texte.indexOf("\n") + 1));
  const image = (i) => detail.usedImages?.[i];
  const pile = detail.threads?.[detail.faultingThread]?.frames ?? [];
  // Le haut de la pile est souvent le système qui arrête le programme : on cherche le premier vrai module.
  const fautif = pile.map((x) => image(x.imageIndex)).find((x) => x?.name && !/^libsystem_/.test(x.name));
  return {
    programme: detail.procName,
    module: fautif?.name ?? "inconnu",
    version: fautif?.CFBundleShortVersionString ?? "?",
    code: detail.exception?.signal ?? detail.exception?.type ?? "?",
  };
}

/** « programmes » : leurs fichiers. Les arrêts notés depuis « secondes ». */
async function recents(programmes, secondes = 120, dossier = DOSSIER) {
  const voulus = new Set(programmes.map((fichier) => path.basename(fichier)));
  const debut = Date.now() - secondes * 1000;
  let noms = [];
  try {
    noms = fs.readdirSync(dossier).filter((nom) => nom.endsWith(".ips"));
  } catch {}
  return noms.flatMap((nom) => {
    const fichier = path.join(dossier, nom);
    try {
      if (fs.statSync(fichier).mtimeMs < debut) return [];
      const arret = lireRapport(fs.readFileSync(fichier, "utf8"));
      return voulus.has(arret.programme) ? [arret] : [];
    } catch {
      return [];
    }
  });
}

module.exports = { lireRapport, recents };
