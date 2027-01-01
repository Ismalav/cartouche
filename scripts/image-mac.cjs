// Fabrique release/Cartouche-<version>-arm64.dmg à partir de release/mac-arm64, avec les outils de macOS.
// Vérifie d'abord que l'application est complète et que sa signature tient.
const { execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { version } = require("../package.json");
const racine = path.join(__dirname, "..");
const appli = path.join(racine, "release", "mac-arm64", "Cartouche.app");
const sortie = path.join(racine, "release", `Cartouche-${version}-arm64.dmg`);

const lancer = (programme, ...args) => execFileSync(programme, args, { encoding: "utf8" });

function verifier() {
  if (!fs.existsSync(appli)) throw new Error("Lance d'abord electron-builder.");
  const dehors = path.join(appli, "Contents", "Resources", "app.asar.unpacked", "electron");
  for (const nom of ["agent.dylib", "outil-banque", "outil-cartouche.jar"])
    if (!fs.existsSync(path.join(dehors, nom))) throw new Error(`Il manque ${nom} dans l'application.`);
  for (const nom of ["agent.dylib", "outil-banque"])
    if (!lancer("lipo", "-archs", path.join(dehors, nom)).includes("arm64"))
      throw new Error(`${nom} n'est pas compilé pour Apple Silicon.`);
  lancer("codesign", "--verify", "--deep", "--strict", appli);
}

/** Dans l'image : l'application, et un raccourci vers le dossier où la glisser. */
function fabriquer() {
  const contenu = fs.mkdtempSync(path.join(os.tmpdir(), "cartouche-dmg-"));
  try {
    lancer("ditto", appli, path.join(contenu, "Cartouche.app"));
    fs.symlinkSync("/Applications", path.join(contenu, "Applications"));
    const format = ["-fs", "HFS+", "-format", "ULMO"];
    lancer("hdiutil", "create", "-volname", "Cartouche", "-srcfolder", contenu, ...format, "-ov", sortie);
    lancer("hdiutil", "verify", sortie);
  } finally {
    fs.rmSync(contenu, { recursive: true, force: true });
  }
}

verifier();
fabriquer();
console.log(sortie, Math.round(fs.statSync(sortie).size / 1048576) + " Mo");
