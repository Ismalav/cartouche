// Compile l'outil qui lit les sauvegardes (dossier banque) vers electron/outil-banque.exe.
// Il faut le SDK .NET 10, rangé dans .dotnet ou installé sur le PC. Usage : node scripts/banque.cjs
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const racine = path.join(__dirname, "..");
const local = path.join(racine, ".dotnet", "dotnet.exe");
const sortie = path.join(racine, "banque", "sortie");
const nom = "outil-banque.exe";

execFileSync(
  fs.existsSync(local) ? local : "dotnet",
  ["publish", path.join(racine, "banque"), "-c", "Release", "-o", sortie, "--nologo", "-v", "quiet"],
  { stdio: "inherit", env: { ...process.env, DOTNET_CLI_TELEMETRY_OPTOUT: "1" } },
);
fs.copyFileSync(path.join(sortie, nom), path.join(racine, "electron", nom));
console.log("Outil de la banque prêt.");
