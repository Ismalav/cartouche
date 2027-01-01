/**
 * Appuie et relâche ce qu'il faut pour que les touches tenues soient celles du masque. « moi.carte » :
 * le code de chaque bit, dans les numéros de ce système.
 */
const avec = (presser) => (fenetre, moi, masque) => {
  moi.carte.forEach((code, i) => {
    const b = (masque >> i) & 1;
    if (code && b !== ((moi.enfonces >> i) & 1)) presser(fenetre, code, !!b);
  });
  moi.enfonces = masque;
};

module.exports = { avec };
