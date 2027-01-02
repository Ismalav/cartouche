// Ce que les amis du joueur voient sur Discord : le jeu, le défi et depuis quand. Jamais les noms qu'il a
// écrits lui-même.
const discord = require("../lib/discord.cjs").creer();
const { IRONMON } = require("../lib/catalogue.cjs");
const { compter, t } = require("../lib/langue.cjs");
const runs = require("../lib/runs.cjs");
const session = require("../lib/session.cjs");
const { optionsDe } = require("./defi.cjs");
const rom = require("../lib/rom.cjs");
const { jeu } = require("./jeux.cjs");
const { reglages } = require("./reglages.cjs");

const PAGE = "https://github.com/Ismalav/cartouche";
const IMAGE = "https://raw.githubusercontent.com/Ismalav/cartouche/main/build/icon.png";
const RAPPEL = 20000;

/** Le temps affiché repart de zéro avec chaque partie. */
let depuis = { pid: null, debut: Date.now() };

function debutDe(pid) {
  if (depuis.pid !== pid) depuis = { pid, debut: Date.now() };
  return depuis.debut;
}

function defiDe(run) {
  const options = optionsDe(run);
  if (!options) return rom.estLibre(run.jeu) ? t("Jeu libre") : "Vanilla";
  const niveau = IRONMON[options.ironmon];
  return `${niveau ? `IronMon ${niveau}` : t("Randomisé")}, ${compter(run.morts ?? 0, "mort")}`;
}

/** Un jeu libre porte le nom de son fichier, écrit par le joueur : il reste chez lui. */
const nomPublic = (cle) => (rom.estLibre(cle) ? t("ROM hack") : t(jeu(cle).nom));

function statut() {
  const courante = session.courante();
  const run = courante && runs.obtenir(courante.run);
  return {
    details: run ? nomPublic(run.jeu) : t("Dans les menus"),
    ...(run && { state: defiDe(run) }),
    timestamps: { start: debutDe(courante?.pid ?? null) },
    assets: { large_image: IMAGE, large_text: "Cartouche" },
    buttons: [{ label: t("Découvrir Cartouche"), url: PAGE }],
  };
}

function montrerStatut() {
  // Pendant un essai, rien ne doit apparaître sur le vrai compte Discord.
  if (process.env.CARTOUCHE_DATA_DIR) return;
  discord.montrer(reglages().discord ? statut() : null).catch(() => {});
}

function suivreDiscord() {
  montrerStatut();
  setInterval(montrerStatut, RAPPEL).unref();
}

module.exports = { montrerStatut, statut, suivreDiscord };
