// Compile l'outil qui lit les sauvegardes (dossier banque) vers electron/outil-banque.exe, ou
// electron/outil-banque sur Mac, pour le processeur de ce Mac.
// Il faut le SDK .NET 10, rangé dans .dotnet ou installé. Usage : node scripts/banque.cjs
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const racine = path.join(__dirname, "..");
const mac = process.platform === "darwin";
const local = path.join(racine, ".dotnet", mac ? "dotnet" : "dotnet.exe");
const sortie = path.join(racine, "banque", "sortie");
const nom = mac ? "outil-banque" : "outil-banque.exe";
const copie = path.join(racine, "electron", nom);
// Sans précision, le projet vise Windows.
const cible = mac ? ["-r", `osx-${process.arch}`] : [];

execFileSync(
  fs.existsSync(local) ? local : "dotnet",
  [
    ...["publish", path.join(racine, "banque"), "-c", "Release", ...cible],
    ...["-o", sortie, "--nologo", "-v", "quiet"],
  ],
  { stdio: "inherit", env: { ...process.env, DOTNET_CLI_TELEMETRY_OPTOUT: "1" } },
);
// macOS retient la signature d'un fichier : récrit sur place, le nouveau programme serait refusé.
fs.rmSync(copie, { force: true });
fs.copyFileSync(path.join(sortie, nom), copie);
console.log("Outil de la banque prêt.");
