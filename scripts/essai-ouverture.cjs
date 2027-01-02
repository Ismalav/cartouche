// L'appli s'ouvre avec des données vides, et sa page répond. Argument : où écrire la capture.
module.exports = async ({ js, etat, image, attendre, args }) => {
  await attendre(4000);
  const { jeux } = await etat();
  const boutons = await js("document.querySelectorAll('button').length");
  if (jeux.length || !boutons) throw new Error(`${jeux.length} jeux, ${boutons} boutons`);
  await image(args[0]);
};
