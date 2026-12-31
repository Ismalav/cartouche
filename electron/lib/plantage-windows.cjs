// Ce que Windows note quand un programme s'arrête d'un coup : le fichier en cause, souvent un pilote.
const { execFile } = require("child_process");
const path = require("path");

const CHAMPS = {
  AppName: "programme",
  ModuleName: "module",
  ModuleVersion: "version",
  ExceptionCode: "code",
};

/** Seuls les noms de fichiers sont gardés : un chemin contiendrait le nom du joueur. */
function lireEvenements(xml) {
  return [...xml.matchAll(/<EventData>(.*?)<\/EventData>/gs)].map(([, donnees]) => {
    const vus = {};
    for (const [, nom, valeur] of donnees.matchAll(/<Data Name='(\w+)'>([^<]*)<\/Data>/g))
      if (CHAMPS[nom]) vus[CHAMPS[nom]] = path.win32.basename(valeur);
    return vus;
  });
}

/** Les arrêts de ces programmes notés depuis « secondes ». */
function recents(programmes, secondes = 120) {
  const voulus = programmes.map((nom) => nom.toLowerCase());
  const filtre = `*[System[Provider[@Name='Application Error'] and (EventID=1000) and TimeCreated[timediff(@SystemTime) <= ${secondes * 1000}]]]`;
  return new Promise((resoudre) =>
    execFile(
      path.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "wevtutil.exe"),
      ["qe", "Application", `/q:${filtre}`, "/f:xml", "/c:20", "/rd:true"],
      { windowsHide: true, timeout: 10_000 },
      (erreur, sortie) =>
        resoudre(
          erreur
            ? []
            : lireEvenements(sortie).filter(({ programme }) => voulus.includes(programme?.toLowerCase())),
        ),
    ),
  );
}

module.exports = { lireEvenements, recents };
