// Nouvelle version :  npm run release -- minor "Ce qui change" "What changed"   (ou patch, major, 1.4.0)
// Les deux textes vont dans « Quoi de neuf » et dans les notes sur GitHub.
// Cartouche installé sur ce PC propose alors « Mettre à jour ». Une fois essayé :  npm run release --
// envoyer
// met en ligne l'installateur sur GitHub, et l'appli de tout le monde le propose. Aucune ROM ni aucune
// partie n'est envoyée.
const { execFileSync, execSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const RACINE = path.join(__dirname, "..");
const sortie = path.join(RACINE, "release");
const fiche = path.join(sortie, "version.json");
const { DEPOT, plusRecent } = require("../electron/lib/maj.cjs");
// « \\n » dans le texte = nouvelle ligne : npm coupe les vraies.
const [genre, texteFr, texteEn] = process.argv.slice(2);
const lignes = (texte) => (texte ?? "").replaceAll("\\n", "\n").split("\n").filter(Boolean);
const fr = lignes(texteFr);
const en = lignes(texteEn);
// GitHub montre les deux langues ; l'appli garde celle du joueur (voir notesPour dans maj.cjs).
const liste = (l) => l.map((x) => "- " + x).join("\n");
const notes = `## English\n${liste(en)}\n\n## Français\n${liste(fr)}`;
const [majeur, mineur, correctif] = require("../package.json").version.split(".").map(Number);

if (genre === "envoyer") {
  const version = JSON.parse(fs.readFileSync(fiche, "utf8"));
  execFileSync(
    "gh",
    [
      "release",
      "create",
      "v" + version.version,
      path.join(sortie, `Installer-Cartouche-${version.version}.exe`),
      // Fabriquée à part, sous Linux : npm run dist:linux.
      ...[path.join(sortie, `Cartouche-${version.version}.AppImage`)].filter((f) => fs.existsSync(f)),
      "--repo",
      DEPOT,
      "--title",
      `Cartouche ${version.version}`,
      "--notes",
      version.notes,
    ],
    { stdio: "inherit" },
  );
  process.exit(0);
}

const version = /^\d+\.\d+\.\d+$/.test(genre ?? "")
  ? genre
  : {
      major: `${majeur + 1}.0.0`,
      minor: `${majeur}.${mineur + 1}.0`,
      patch: `${majeur}.${mineur}.${correctif + 1}`,
    }[genre];

if (!version || !fr.length || fr.length !== en.length) {
  console.error(
    'Utilisation : npm run release -- patch|minor|major|1.2.3 "Ce qui change" "What changed"  puis : npm run release -- envoyer',
  );
  process.exit(1);
}

const enAvance = require("../electron/lib/cadeaux.json").find((c) => plusRecent(c.version, version));
if (enAvance) {
  console.error(
    `Le cadeau de la ${enAvance.version} ne sortirait pas : change sa version dans cadeaux.json.`,
  );
  process.exit(1);
}

const run = (ligne) => {
  console.log("> " + ligne);
  execSync(ligne, { stdio: "inherit", cwd: RACINE });
};

fs.rmSync(fiche, { force: true }); // rien n'est proposé pendant la fabrication
run(`npm version ${version} --allow-same-version --no-git-tag-version`);
const fNouveautes = path.join(RACINE, "electron", "lib", "nouveautes.json");
const anciennes = JSON.parse(fs.readFileSync(fNouveautes, "utf8")).filter((n) => n.version !== version);
fs.writeFileSync(fNouveautes, JSON.stringify([{ version, fr, en }, ...anciennes], null, 2) + "\n");
run("npm run dist");
fs.writeFileSync(fiche, JSON.stringify({ version, notes, date: new Date().toISOString() }, null, 2));
console.log(`Cartouche ${version} est prêt : l'application installée proposera la mise à jour.`);
