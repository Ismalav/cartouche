// Compile l'outil qui lit les sauvegardes (dossier banque) vers electron/outil-banque.exe, ou
// electron/outil-banque sur Mac (pour le processeur de ce Mac) et sous Linux.
// Il faut le SDK .NET 10, rangé dans .dotnet ou installé. Usage : node scripts/banque.cjs
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const { programme } = require("../electron/lib/plateforme/index.cjs");

const racine = path.join(__dirname, "..");
const local = path.join(racine, ".dotnet", programme.outil("dotnet"));
const sortie = path.join(racine, "banque", "sortie");
const nom = programme.outil("outil-banque");
const copie = path.join(racine, "electron", nom);
const cible = { darwin: `osx-${process.arch}`, linux: "linux-x64" }[process.platform] ?? "win-x64";
/** À sa première utilisation, .NET ajouterait sinon un certificat pour les sites web au trousseau. */
const DISCRET = { DOTNET_CLI_TELEMETRY_OPTOUT: "1", DOTNET_GENERATE_ASPNET_CERTIFICATE: "false" };

execFileSync(
  fs.existsSync(local) ? local : "dotnet",
  [
    ...["publish", path.join(racine, "banque"), "-c", "Release", "-r", cible],
    ...["-o", sortie, "--nologo", "-v", "quiet"],
  ],
  { stdio: "inherit", env: { ...process.env, ...DISCRET } },
);
// macOS retient la signature d'un fichier : récrit sur place, le nouveau programme serait refusé.
fs.rmSync(copie, { force: true });
fs.copyFileSync(path.join(sortie, nom), copie);
console.log("Outil de la banque prêt.");
