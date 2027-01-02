import fs from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { base, req } from "./aide";

const themes = req("../electron/lib/themes.cjs");

it("lit le nom et l'auteur en tête du fichier, sinon prend le nom du fichier", () => {
  expect(themes.entete("/**\n * @name Rouge vif\n * @author R1\n */", "a.css")).toEqual({
    nom: "Rouge vif",
    auteur: "R1",
  });
  expect(themes.entete("/**\n * @name Seul\n * @author \n */", "a.css").auteur).toBe("");
  expect(themes.entete("body{}", "nuit-bleue.css").nom).toBe("nuit-bleue");
});

it("livre l'exemple du Nouvel An avec un nom, sans image à l'intérieur", () => {
  const fichier = themes.ajouterExemple();
  expect(fichier).toBe("nouvel-an.css");
  expect(themes.entete(themes.lire(fichier), fichier).auteur).toBe("Cartouche");
  expect(themes.lire(fichier)).not.toMatch(/url\("(?!etat:)/);
  fs.rmSync(themes.cheminDe(fichier));
});

it("ne sort jamais du dossier des thèmes", () => {
  for (const nom of ["../reglages.css", "..\\reglages.css", "C:\\a.css", "a.css:b.css", "reglages.json", ""])
    expect(() => themes.cheminDe(nom)).toThrow();
});

it("importe sans écraser un thème du même nom", () => {
  const source = path.join(base, "bleu.css");
  fs.writeFileSync(source, "/** @name Bleu */");
  expect(themes.importer(source)).toBe("bleu.css");
  expect(themes.importer(source)).toBe("bleu-2.css");
  expect(themes.lister().map((theme: { nom: string }) => theme.nom)).toEqual(["Bleu", "Bleu"]);
});

it("allume le thème du moment une seule fois, puis rend celui de base", () => {
  const { allumer, poserThemeDuMoment } = req("../electron/appli/themes.cjs");
  const { reglages } = req("../electron/appli/reglages.cjs");
  poserThemeDuMoment("nouvel-an.css");
  expect(reglages().themesCss).toEqual(["nouvel-an.css"]);
  allumer("nouvel-an.css", false);
  poserThemeDuMoment("nouvel-an.css");
  expect(reglages().themesCss).toEqual([]);
  allumer("nouvel-an.css", true);
  poserThemeDuMoment(null);
  expect(reglages().themesCss).toEqual([]);
  fs.rmSync(themes.cheminDe("nouvel-an.css"));
});

it("démarre même si le système ne peut plus surveiller de dossier", () => {
  const vrai = req("node:fs");
  const [watch, erreur] = [vrai.watch, console.error];
  const dites: string[] = [];
  console.error = (...mots: string[]) => dites.push(mots.join(" "));
  vrai.watch = () => {
    throw new Error("EMFILE");
  };
  try {
    themes.surveiller(() => {});
  } finally {
    vrai.watch = watch;
    console.error = erreur;
  }
  expect(dites).toEqual(["Dossier des thèmes : EMFILE"]);
});
