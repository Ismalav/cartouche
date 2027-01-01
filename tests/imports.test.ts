import { expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const racine = path.resolve(__dirname, "..", "electron");
const fichiers = fs
  .readdirSync(racine, { recursive: true, encoding: "utf8" })
  .filter((nom) => nom.endsWith(".cjs"))
  .map((nom) => path.join(racine, nom));

const IMPORT = /const \{([^}]+)\} = require\("(\.[^"]+\.cjs)"\)/g;

/** Les noms qu'un fichier demande à un autre qui ne les donne pas. */
function manquants(fichier: string) {
  const texte = fs.readFileSync(fichier, "utf8");
  return [...texte.matchAll(IMPORT)].flatMap(([, noms, cible]) => {
    const source = fs.readFileSync(path.resolve(path.dirname(fichier), cible), "utf8");
    // La couche plateforme charge ses parties à la demande : leurs noms sont dans sa liste.
    const parties = /const PARTIES = \[([^\]]*)\]/.exec(source)?.[1];
    const donnes = parties ?? source.slice(source.lastIndexOf("module.exports ="));
    return noms
      .split(",")
      .map((nom) => nom.split(":")[0].trim())
      .filter((nom) => nom && !new RegExp(`\\b${nom}\\b`).test(donnes))
      .map((nom) => `${path.relative(racine, fichier)} : ${nom} de ${cible}`);
  });
}

it("chaque nom importé existe dans le fichier d'où il vient", () => {
  expect(fichiers.length).toBeGreaterThan(50);
  expect(fichiers.flatMap(manquants)).toEqual([]);
});
