const cadre = require("../lib/cadre.cjs");
const { palette } = require("../lib/couleurs.cjs");
const langue = require("../lib/langue.cjs");
const obs = require("../lib/obs.cjs");
const runs = require("../lib/runs.cjs");
const session = require("../lib/session.cjs");
const { Souci } = require("../lib/util.cjs");
const { MAC } = require("../lib/plateforme.cjs");
const { PERMIS, enregistrer, langueVoulue, reglages } = require("./reglages.cjs");
const { enregistrer, estPermis, langueVoulue, reglages } = require("./reglages.cjs");
const { montrerStatut } = require("./statut-discord.cjs");
const { pousser } = require("./etat.cjs");
const { limiteDe } = require("./defi.cjs");
const { dire } = require("./messages.cjs");
const commun = require("./commun.cjs");

const { t } = langue;

const enPleinEcran = (fen) => (MAC ? fen.isSimpleFullScreen() : fen.isFullScreen());
const mettrePleinEcran = (fen, oui) => (MAC ? fen.setSimpleFullScreen(oui) : fen.setFullScreen(oui));

function regler(cle, valeur) {
  if (!estPermis(cle, valeur)) throw new Souci("Ce réglage n'existe pas.");
  enregistrer({ [cle]: valeur });
  if (cle === "son") session.mettreSon(valeur);
  if (cle === "volume") session.mettreVolume(valeur);
  if (cle === "disposition") session.choisirDisposition(valeur);
  if (cle === "fiche") cadre.poser(true);
  if (cle === "fenetre") mettrePleinEcran(commun.fen, !valeur);
  if (cle === "obs") lancerObs();
  if (cle === "langue") langue.definir(langueVoulue());
  if (cle === "discord" || cle === "langue") montrerStatut();
  pousser();
}

const basculerPleinEcran = () => regler("fenetre", enPleinEcran(commun.fen));

const lancerObs = () =>
  obs.regler(
    reglages().obs,
    () => {
      const courante = session.courante();
      const x = courante && runs.obtenir(courante.run);
      return {
        theme: reglages().theme,
        couleurs: palette(reglages().theme, reglages().couleurs),
        run: x && {
          titre: x.options && x.numero ? t`Tentative ${x.numero}` : x.nom,
          temps: courante.temps,
          morts: langue.compter(x.morts ?? 0, "mort"),
          limite: limiteDe(x) ? t`Niveau max ${limiteDe(x).niveau}` : "",
        },
      };
    },
    (x) => dire(x, "erreur"),
  );

module.exports = { basculerPleinEcran, enPleinEcran, lancerObs, regler };
