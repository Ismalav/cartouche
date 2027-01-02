// Repère un jeu figé : la console tourne encore, avec sa musique, mais le jeu ne dessine plus rien.

/** Aucun chargement n'est aussi long, même en vitesse normale. */
const FIGE_APRES = 30_000;
const RELEVE_TOUTES_LES = 5 * 60_000;

const nouvelle = () => ({ immobileDepuis: null, fige: false, releve: 0 });

/** Ce qui vient de changer : « fige », « repart », « releve » pour un relevé régulier, ou null. */
function suivre(sante, { fpsJeu, fpsSysteme }, maintenant) {
  if (fpsJeu === undefined) return null;
  if (!(fpsSysteme > 0)) {
    sante.immobileDepuis = null;
    return null;
  }
  if (fpsJeu > 0) {
    const repart = sante.fige;
    Object.assign(sante, { immobileDepuis: null, fige: false });
    if (repart) return "repart";
    if (maintenant - sante.releve < RELEVE_TOUTES_LES) return null;
    sante.releve = maintenant;
    return "releve";
  }
  sante.immobileDepuis ??= maintenant;
  if (sante.fige || maintenant - sante.immobileDepuis < FIGE_APRES) return null;
  sante.fige = true;
  return "fige";
}

module.exports = { nouvelle, suivre };
