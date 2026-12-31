// Une valeur qui change pendant l'animation : des images clés, reliées par des courbes de Hermite.

/** « pente » absente : des lignes droites. */
const courbe = (cles, valeur, pente) => ({
  cles,
  valeurs: cles.map((_, i) => valeur(i)),
  pentes: pente ? cles.map((_, i) => pente(i)) : null,
});

/** Une valeur fixe est un simple nombre. */
function valeurA(piste, image) {
  if (typeof piste !== "object") return piste;
  const { cles, valeurs, pentes } = piste;
  const suivante = cles.findIndex((cle) => cle > image);
  if (suivante === 0) return valeurs[0];
  if (suivante < 0) return valeurs.at(-1);
  const i = suivante - 1;
  const duree = cles[suivante] - cles[i];
  const x = (image - cles[i]) / duree;
  if (!pentes) return valeurs[i] + (valeurs[suivante] - valeurs[i]) * x;
  const reste = x - 1;
  return (
    valeurs[i] +
    (valeurs[i] - valeurs[suivante]) * (2 * x - 3) * x * x +
    duree * x * reste * (pentes[i] * reste + pentes[suivante] * x)
  );
}

module.exports = { courbe, valeurA };
