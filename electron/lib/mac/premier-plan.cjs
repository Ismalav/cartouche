// Accès aux fenêtres des émulateurs sur macOS. Mêmes fonctions que la version Windows ; une fenêtre est
// un objet de apple.cjs.
const apple = require("./apple.cjs");
const { traduire, depuisQt, drapeaux } = require("./touches.cjs");

const toutes = (pid) => apple.fenetresDe(pid).map((h) => ({ h, titre: apple.titre(h) }));

const grandes = new Map(); // pid → { h, lu }

/** La plus grande fenêtre du programme. Demandée à chaque touche : une seconde de mémoire suffit. */
function principale(pid) {
  const garde = grandes.get(pid);
  if (garde && Date.now() - garde.lu < 1000) return garde.h;
  let mieux = null;
  let aire = -1;
  for (const h of apple.fenetresDe(pid)) {
    const p = apple.place(h);
    if (p && p.l * p.h > aire) {
      aire = p.l * p.h;
      mieux = h;
    }
  }
  // Occupé, le programme ne répond pas : sa fenêtre est toujours là.
  mieux ??= garde?.h ?? null;
  if (mieux) grandes.set(pid, { h: mieux, lu: Date.now() });
  return mieux;
}

function envoyer(pid, vk, bas, avecMajuscule = false) {
  const t = traduire(vk);
  if (!t) return false;
  if (avecMajuscule) t.maj = true;
  return apple.envoyerTouche(pid, t.code, bas, drapeaux(t));
}

function touche(pid, vk, fois = 1) {
  if (!principale(pid)) return false;
  for (let i = 0; i < fois; i++) {
    envoyer(pid, vk, true);
    envoyer(pid, vk, false);
  }
  return true;
}

const presser = (h, vk, bas) => envoyer(h.pid, vk, bas);

function avecMaj(pid, vk) {
  if (apple.auPremierPlan() !== pid) return false;
  envoyer(pid, vk, true, true);
  return envoyer(pid, vk, false, true);
}

let disposition = null;
const versWindows = (code) => depuisQt(code, (disposition ??= apple.disposition()));

function tenir(h, moi, masque) {
  moi.carte.forEach((vk, i) => {
    const b = (masque >> i) & 1;
    if (vk && b !== ((moi.enfonces >> i) & 1)) presser(h, vk, !!b);
  });
  moi.enfonces = masque;
}

module.exports = {
  basEnfonce: apple.sourisEnfoncee,
  /** La barre de menus est en haut de l'écran : rien à enlever dans la fenêtre. */
  aBordure: () => false,
  toutes,
  titre: apple.titre,
  presser,
  avecMaj,
  versWindows,
  tenir,
  pid: apple.auPremierPlan,
  principale,
  touche,
  fermer: apple.quitter,
  fermerFenetre: (h) => apple.quitter(h.pid),
  /** La première fois, macOS ouvre lui-même sa demande et ajoute Cartouche à la liste. */
  autorise: () => require("electron").systemPreferences.isTrustedAccessibilityClient(true),
  oublier(pid) {
    grandes.delete(pid);
    disposition = null; // le joueur peut changer de clavier entre deux parties
    apple.oublier(pid);
  },
  F4: 0x73,
  F7: 0x76,
  F17: 0x80,
  F18: 0x81,
  F19: 0x82,
  F20: 0x83,
  F21: 0x84,
  F22: 0x85,
  F23: 0x86,
  F24: 0x87,
};
