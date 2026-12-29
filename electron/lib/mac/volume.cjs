// macOS n'a pas de mélangeur par programme : le volume part avec les réglages de l'émulateur, au
// lancement.
module.exports = { regler: () => true, nomSortie: async () => "", surManette: async () => false };
