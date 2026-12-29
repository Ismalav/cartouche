// Partage de l'écran entre le jeu et la fiche. Utilisé par la fenêtre du jeu (cadre.cjs) et par la page.
/**
 * Le petit écran d'Azahar : 2,25 fois plus petit que le grand, 4 pixels d'écart (qtconfig.cjs). Mesures
 * dans la largeur donnée.
 */
const PROPORTION = 2.25;
const ECART = 4;
const BANDE = 0.25;
const bandeDe = (l) => Math.max(280, Math.round(l * BANDE));

/**
 * Où va le jeu et où va la fiche, dans la surface donnée. « trou » : la fiche est posée dans l'image du
 * jeu. macOS ne sait pas trouer la fenêtre d'un autre programme : la fiche y a toujours sa bande.
 */
function plan(largeur, hauteur, disposition, fiche, trou = true) {
  if (!fiche) return { jeu: { x: 0, y: 0, l: largeur, h: hauteur }, fiche: null };
  if (trou && disposition === "large") {
    const echelle = Math.min(largeur / (400 + 320 / PROPORTION), hauteur / 240);
    const marge = (largeur - echelle * (400 + 320 / PROPORTION)) / 2;
    const haut = (hauteur - 240 * echelle) / 2;
    const x = Math.round(marge + 400 * echelle + ECART);
    const b = Math.round(haut + 240 * echelle - (240 * echelle) / PROPORTION) - ECART;
    return {
      jeu: { x: 0, y: 0, l: largeur, h: hauteur },
      fiche: { x, y: 0, l: largeur - x, h: b },
      trou: true,
    };
  }
  const bande = bandeDe(largeur);
  return {
    jeu: { x: 0, y: 0, l: largeur - bande, h: hauteur },
    fiche: { x: largeur - bande, y: 0, l: bande, h: hauteur },
  };
}

const zone = (x, y, large) => ({
  x: Math.round(x),
  y: Math.round(y),
  l: Math.round(large),
  h: Math.round((large * 3) / 4),
});

/**
 * Un jeu DS a deux écrans de même taille, chacun dans sa fenêtre : « ecrans » donne leur place, celui du
 * haut d'abord. « inverse » les échange.
 */
function planDs(largeur, hauteur, disposition, fiche, inverse) {
  const bande = fiche ? bandeDe(largeur) : 0;
  const libre = largeur - bande;
  let haut;
  let bas = null;
  let zoneFiche = bande ? { x: libre, y: 0, l: bande, h: hauteur } : null;
  if (disposition === "large") {
    const grand = Math.min(largeur * (1 - BANDE), (hauteur * 4) / 3);
    const petit = Math.min(largeur - grand - ECART, grand / PROPORTION);
    const x = (largeur - grand - ECART - petit) / 2;
    const y = (hauteur - (grand * 3) / 4) / 2;
    haut = zone(x, y, grand);
    bas = zone(x + grand + ECART, 0, petit);
    bas.y = haut.y + haut.h - bas.h;
    if (fiche) zoneFiche = { x: bas.x, y: 0, l: largeur - bas.x, h: bas.y - ECART };
  } else if (disposition === "cote") {
    const cote = Math.min((libre - ECART) / 2, (hauteur * 4) / 3);
    const x = (libre - 2 * cote - ECART) / 2;
    const y = (hauteur - (cote * 3) / 4) / 2;
    haut = zone(x, y, cote);
    bas = zone(x + cote + ECART, y, cote);
  } else if (disposition === "hybride") {
    const cote = Math.min(libre, (((hauteur - ECART) / 2) * 4) / 3);
    const y = (hauteur - ECART - (cote * 3) / 2) / 2;
    haut = zone((libre - cote) / 2, y, cote);
    bas = zone((libre - cote) / 2, 0, cote);
    bas.y = haut.y + haut.h + ECART;
  } else {
    const c = Math.min(libre, (hauteur * 4) / 3);
    haut = zone((libre - c) / 2, (hauteur - (c * 3) / 4) / 2, c);
  }
  return { ecrans: inverse ? [bas, haut] : [haut, bas], fiche: zoneFiche };
}

/** La GBA n'a qu'un écran, au format 3:2. */
function planGba(largeur, hauteur, fiche) {
  const bande = fiche ? bandeDe(largeur) : 0;
  const large = Math.min(largeur - bande, (hauteur * 3) / 2);
  const haute = Math.round((large * 2) / 3);
  return {
    jeu: {
      x: Math.round((largeur - bande - large) / 2),
      y: Math.round((hauteur - haute) / 2),
      l: Math.round(large),
      h: haute,
    },
    fiche: bande ? { x: largeur - bande, y: 0, l: bande, h: hauteur } : null,
  };
}

/** « choix » : { console, disposition, fiche, inverse, trou }. */
function placer(largeur, hauteur, choix) {
  if (choix.console === "gba") return planGba(largeur, hauteur, choix.fiche);
  return choix.console === "ds"
    ? planDs(largeur, hauteur, choix.disposition, choix.fiche, choix.inverse)
    : plan(largeur, hauteur, choix.disposition, choix.fiche, choix.trou);
}

module.exports = { plan, planDs, planGba, placer };
