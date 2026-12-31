// Compile l'outil Java contre le jar officiel de FVX. Usage : node scripts/java.cjs [chemin de UPR-FVX.jar]
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { outils } = require("../electron/lib/outils.cjs");
const racine = path.join(__dirname, "..");
const jar = process.argv[2] || path.join(outils.fvx.dossier(), "UPR-FVX.jar");

if (!fs.existsSync(jar))
  throw new Error("UPR-FVX.jar introuvable : lance d'abord l'appli, ou donne son chemin.");

// FVX 1.6.3 est compilé pour Java 25 : il faut un JDK 25 ou plus, rangé dans .jdk ou désigné par
// CARTOUCHE_JDK.
const bin = path.join(process.env.CARTOUCHE_JDK || path.join(racine, ".jdk"), "bin");
const tmp = path.join(racine, "java", "classes");
const sortie = path.join(racine, "electron", "outil-cartouche.jar");
fs.rmSync(tmp, { recursive: true, force: true });

execFileSync(
  path.join(bin, process.platform === "win32" ? "javac.exe" : "javac"),
  [
    "--release",
    "25",
    "-encoding",
    "UTF-8",
    "-cp",
    jar,
    "-d",
    tmp,
    ...fs
      .readdirSync(path.join(racine, "java"))
      .filter((f) => f.endsWith(".java"))
      .map((f) => path.join(racine, "java", f)),
  ],
  { stdio: "inherit" },
);

execFileSync(
  path.join(bin, process.platform === "win32" ? "jar.exe" : "jar"),
  ["--create", "--file", sortie, "-C", tmp, "."],
  { stdio: "inherit" },
);
fs.rmSync(tmp, { recursive: true, force: true });
console.log("Outil Java prêt :", sortie);
