// Le son d'un émulateur, réglé par son agent sur sa propre sortie.
const agents = require("./agents.cjs");

/** « niveau » de 0 à 1. Rend vrai si le programme a bien une sortie de son à régler. */
function regler(pid, niveau, muet) {
  const agent = agents.de(pid);
  if (!agent) return false;
  // Pendant les essais, rien ne remet le son. L'agent garde le niveau pour une sortie ouverte plus tard.
  agent.demander("volume", { niveau: muet || process.env.CARTOUCHE_MUET ? 0 : niveau });
  return agent.son;
}

module.exports = {
  regler,
  /** macOS n'envoie pas le son vers une manette qu'on branche. */
  surManette: async () => false,
};
