// Morts, boss battus et soins, comptés en jeu ou corrigés dans le menu.
const runs = require("../lib/runs.cjs");
const langue = require("../lib/langue.cjs");
const { t } = require("../lib/langue.cjs");
const { Souci } = require("../lib/util.cjs");
const { soinsDe, limiteDe, phraseLimite } = require("./defi.cjs");
const { pousser } = require("./etat.cjs");

function soins(id, de) {
  const r = runs.modifier(id, { soins: Math.max(0, (runs.obtenir(id).soins ?? 0) + (de > 0 ? 1 : -1)) });
  const comptes = soinsDe(r) ?? { faits: r.soins, max: 10 };
  pousser();
  return comptes.faits > comptes.max
    ? t`Soin ${comptes.faits} : la limite de ${comptes.max} est dépassée`
    : t`Soin ${comptes.faits} sur ${comptes.max}`;
}

function soinPlus(id, quoi) {
  const k = quoi === "ligue" ? "soinLigue" : "soinPlus";
  runs.modifier(id, { [k]: !runs.obtenir(id)[k] });
  pousser();
}

function morts(id, ecart) {
  const r = runs.obtenir(id);
  const total = Math.max(0, (r.morts ?? 0) + (ecart > 0 ? 1 : -1));
  // Une mort enlevée rend son Pokémon.
  runs.modifier(id, { morts: total, tombes: (r.tombes ?? []).slice(0, total) });
  pousser();
  return langue.compter(total, "mort");
}

function boss(id, ecart) {
  const r = runs.obtenir(id);
  const limite = limiteDe(r);
  if (!limite) throw new Souci("Cette run n'a pas de limites de niveau.");
  runs.modifier(id, { boss: Math.min(limite.total, Math.max(0, limite.rang + (ecart > 0 ? 1 : -1))) });
  pousser();
  return phraseLimite(limiteDe(runs.obtenir(id)));
}

module.exports = { morts, boss, soins, soinPlus };
