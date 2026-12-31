// Fabrique release/Installer-Cartouche-<version>.exe à partir de release/win-unpacked, avec le NSIS
// d'electron-builder.
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { getMakeNsisPath } = require("app-builder-lib/out/toolsets/windows");
const { version } = require("../package.json");
const racine = path.join(__dirname, "..");
const appli = path.join(racine, "release", "win-unpacked");
const sortie = path.join(racine, "release", `Installer-Cartouche-${version}.exe`);

(async () => {
  if (!fs.existsSync(path.join(appli, "Cartouche.exe"))) throw new Error("Lance d'abord electron-builder.");
  const nsis = await getMakeNsisPath();
  execFileSync(
    nsis.path,
    [
      "/V2",
      "/WX",
      `/DVERSION=${version}`,
      `/DAPPLI=${appli}`,
      `/DSORTIE=${sortie}`,
      path.join(racine, "installateur", "cartouche.nsi"),
    ],
    { stdio: "inherit", env: { ...process.env, ...nsis.env } },
  );
  console.log(sortie, Math.round(fs.statSync(sortie).size / 1048576) + " Mo");
})();
