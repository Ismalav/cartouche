const { execFile, spawn } = require("child_process");
const path = require("path");

function ouvert(fichier) {
  const exe = path.basename(fichier);
  return new Promise((resoudre) =>
    execFile(
      "tasklist",
      ["/FI", `IMAGENAME eq ${exe}`, "/NH", "/FO", "CSV"],
      { windowsHide: true },
      (e, out) => resoudre(String(out).toLowerCase().includes(exe.toLowerCase())),
    ),
  );
}

const arreter = (processus) => processus.kill();

module.exports = {
  exe: (nom) => `${nom}.exe`,
  /** Un outil compilé avec Cartouche. */
  outil: (nom) => `${nom}.exe`,
  /** Là où melonDS cherche ses données : à côté de son programme. */
  portable: (temoin) => path.join(path.dirname(temoin), "portable"),
  /** Ce que melonDS doit recevoir en plus au lancement. */
  envMelon: {},
  envMgba: {},
  /** mGBA n'enlève la bordure de sa fenêtre qu'en plein écran. */
  pleinEcranMgba: 1,
  pleinEcranAzahar: true,
  ouvert,
  lancer: spawn,
  arreter,
  forcer: arreter,
  /** Rien à relever sur un programme figé : Windows n'a pas d'outil pour cela. */
  examiner: async () => null,
};
