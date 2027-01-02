// Randomise un jeu DS modifié sans lancer l'appli, pour essayer sous Linux ou Windows.
//   node scripts/melanger.cjs <jeu.nds> <sortie.nds> [--seed 123] [--sauvages proche|hasard|origine]
//     [--dresseurs proche|hasard|origine] [--legendaires]
const fs = require("fs");
const crypto = require("crypto");
const { parseArgs } = require("util");
const { melanger, DEFAUTS } = require("../electron/lib/melangeur-ds.cjs");
const { Souci } = require("../electron/lib/util.cjs");

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      seed: { type: "string", default: String(crypto.randomBytes(6).readUIntBE(0, 6)) },
      sauvages: { type: "string", default: DEFAUTS.sauvages },
      dresseurs: { type: "string", default: DEFAUTS.dresseurs },
      legendaires: { type: "boolean", default: DEFAUTS.legendaires },
    },
  });
  const [entree, sortie] = positionals;
  if (!entree || !sortie) throw new Souci("Il faut deux fichiers : le jeu d'origine, puis la ROM à créer.");
  const rom = fs.readFileSync(entree);
  const { hack, journal } = melanger(rom, values);
  // « wx » : refuse d'écraser un fichier, donc aussi le jeu d'origine.
  fs.writeFileSync(sortie, rom, { flag: "wx" });
  fs.writeFileSync(sortie + ".log", journal.join("\n") + "\n");
  console.log(`${hack.nom} randomisé. Seed : ${values.seed}\n${sortie}`);
} catch (e) {
  console.error(e.code === "EEXIST" ? "Le fichier de sortie existe déjà. Rien n'a été écrasé." : e.message);
  process.exitCode = 1;
}
