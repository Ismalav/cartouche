// Ce que plusieurs fichiers de l'appli lisent et changent. Rempli au démarrage par main.cjs.
module.exports = {
  fen: null,
  /** L'opération longue en cours : { texte, part }, ou null. */
  tache: null,
  /** La run qui se ferme pour rouvrir, ou pour laisser la place à la suivante : { run, suivante }, ou null. */
  enchaine: null,
  /** Une manette a-t-elle servi depuis qu'elle est branchée ? C'est la page qui le dit. */
  manette: false,
  /** Ce qui est branché : une manette Xbox, une autre. */
  manettes: { xbox: false, autre: false },
  /** Vrai pendant que le joueur écrit dans la fiche : le jeu ne reprend pas le clavier. */
  saisie: false,
  carte: null,
  /** La version du pilote de chaque carte graphique, pour le rapport. */
  pilotes: [],
  maj: null,
  /** Ce que la page montre du Soul Link. Donné par lien.cjs. */
  lien: () => null,
};
