// Les décors des boîtes, dessinés ici en gros pixels. Le tirage est fixe : une boîte garde le sien.
type Hasard = () => number;
type Fond = { couleur: string; peindre: (toile: CanvasRenderingContext2D, hasard: Hasard) => void };

export const LARGEUR = 160;
export const HAUTEUR = 108;

const tirage =
  (graine: number): Hasard =>
  () =>
    (graine = (graine * 16807) % 2147483647) / 2147483647;

const entier = (hasard: Hasard, max: number) => Math.floor(hasard() * max);

function rectangle(
  toile: CanvasRenderingContext2D,
  couleur: string,
  x: number,
  y: number,
  largeur: number,
  hauteur: number,
) {
  toile.fillStyle = couleur;
  toile.fillRect(x, y, largeur, hauteur);
}

/** Des bandes de couleur, de haut en bas. */
function bandes(toile: CanvasRenderingContext2D, couleurs: string[]) {
  const hauteur = Math.ceil(HAUTEUR / couleurs.length);
  couleurs.forEach((couleur, i) => rectangle(toile, couleur, 0, i * hauteur, LARGEUR, hauteur));
}

/** Un sol en vague jusqu'en bas. « sommet » : sa hauteur moyenne. */
function vague(
  toile: CanvasRenderingContext2D,
  couleur: string,
  { sommet, ampleur, periode }: { sommet: number; ampleur: number; periode: number },
) {
  for (let x = 0; x < LARGEUR; x++) {
    const y = HAUTEUR - sommet + Math.round(Math.sin(x / periode + sommet) * ampleur);
    rectangle(toile, couleur, x, y, 1, HAUTEUR - y);
  }
}

function sapin(
  toile: CanvasRenderingContext2D,
  x: number,
  y: number,
  { taille, clair, fonce }: { taille: number; clair: string; fonce: string },
) {
  for (let i = 0; i < taille; i++) {
    const demi = Math.floor((i % 7) + i / 2.2) + 1;
    rectangle(toile, i % 5 > 2 ? fonce : clair, x - demi, y + i, demi * 2, 1);
  }
  rectangle(toile, "#6d4a2c", x - 1, y + taille, 3, 4);
}

function foret(toile: CanvasRenderingContext2D, hasard: Hasard) {
  bandes(toile, ["#a9dc8e"]);
  for (let y = 0; y < HAUTEUR; y += 12)
    for (let x = (y / 12) % 2 ? 12 : 0; x < LARGEUR; x += 24) rectangle(toile, "#9bd280", x, y, 12, 12);
  for (let x = -2; x < LARGEUR + 8; x += 19)
    sapin(toile, x, -7 - entier(hasard, 4), { taille: 17, clair: "#3f9a55", fonce: "#2f8047" });
  for (let x = 4; x < LARGEUR + 8; x += 17)
    sapin(toile, x, HAUTEUR - 15 + entier(hasard, 4), { taille: 18, clair: "#358c4c", fonce: "#276f3d" });
}

function ocean(toile: CanvasRenderingContext2D, hasard: Hasard) {
  bandes(toile, ["#8edcf2", "#7bd0ee", "#69c2e8", "#58b2e0"]);
  for (let i = 0; i < 46; i++) {
    const [x, y] = [entier(hasard, LARGEUR), entier(hasard, HAUTEUR)];
    const largeur = 3 + entier(hasard, 7);
    rectangle(toile, "#fff8", x, y, largeur, 1);
    rectangle(toile, "#fff8", x + 2, y + 1, largeur - 2, 1);
  }
  vague(toile, "#3f95cf", { sommet: 15, ampleur: 2, periode: 7 });
  vague(toile, "#2f7fbd", { sommet: 10, ampleur: 2, periode: 7 });
  vague(toile, "#f3dfa0", { sommet: 5, ampleur: 2, periode: 7 });
  toile.strokeStyle = "#ffffffa0";
  for (let i = 0; i < 16; i++) {
    const taille = 2 + entier(hasard, 3);
    toile.strokeRect(entier(hasard, LARGEUR) + 0.5, entier(hasard, 70) + 8.5, taille, taille);
  }
}

function immeubles(
  toile: CanvasRenderingContext2D,
  hasard: Hasard,
  { mur, vitre, bas, ecart }: { mur: string; vitre: string; bas: number; ecart: number },
) {
  let x = -4;
  while (x < LARGEUR) {
    const largeur = 9 + entier(hasard, 10);
    const haut = HAUTEUR - bas - entier(hasard, 16);
    rectangle(toile, mur, x, haut, largeur, HAUTEUR - haut);
    for (let y = haut + 3; y < HAUTEUR - 1; y += 4)
      for (let i = x + 2; i < x + largeur - 2; i += 3)
        if (hasard() > 0.45) rectangle(toile, vitre, i, y, 1, 2);
    x += largeur + ecart;
  }
}

function etoiles(toile: CanvasRenderingContext2D, hasard: Hasard, nombre: number) {
  for (let i = 0; i < nombre; i++)
    rectangle(toile, "#fff", entier(hasard, LARGEUR), entier(hasard, 50), 1, 1);
}

function ville(toile: CanvasRenderingContext2D, hasard: Hasard) {
  bandes(toile, ["#5a4fa3", "#6f5cb3", "#8a69bf", "#a878c6", "#c98cc9"]);
  etoiles(toile, hasard, 40);
  immeubles(toile, hasard, { mur: "#473a86", vitre: "#8f7fd0", bas: 20, ecart: 0 });
  immeubles(toile, hasard, { mur: "#2a2158", vitre: "#ffd86b", bas: 9, ecart: 1 });
}

function cactus(toile: CanvasRenderingContext2D, x: number) {
  const morceaux = [
    [0, 31, 4, 20],
    [-5, 26, 5, 2],
    [-5, 30, 2, 5],
    [4, 22, 5, 2],
    [7, 28, 2, 7],
  ];
  for (const [dx, bas, largeur, hauteur] of morceaux)
    rectangle(toile, "#4c9b62", x + dx, HAUTEUR - bas, largeur, hauteur);
}

function desert(toile: CanvasRenderingContext2D) {
  bandes(toile, ["#ffe3a3"]);
  for (let i = 0; i < 9; i++)
    for (let x = 0; x < LARGEUR; x++)
      rectangle(toile, "#ffd98a", x, 8 + i * 11 + Math.round(Math.sin(x / 13 + i * 1.7) * 3), 1, 2);
  vague(toile, "#f0b45e", { sommet: 20, ampleur: 5, periode: 19 });
  vague(toile, "#dc9443", { sommet: 11, ampleur: 4, periode: 15 });
  cactus(toile, 14);
  cactus(toile, 139);
}

function neige(toile: CanvasRenderingContext2D, hasard: Hasard) {
  bandes(toile, ["#b5d8f0", "#c4e1f4", "#d4eaf7", "#e2f1fa"]);
  vague(toile, "#c7ddec", { sommet: 24, ampleur: 6, periode: 23 });
  for (let x = 5; x < LARGEUR; x += 24)
    sapin(toile, x, HAUTEUR - 27 + entier(hasard, 5), { taille: 16, clair: "#f4fbff", fonce: "#7fb2c4" });
  vague(toile, "#f7fcff", { sommet: 9, ampleur: 2, periode: 17 });
  for (let i = 0; i < 70; i++) {
    const taille = 1 + entier(hasard, 2);
    rectangle(toile, "#fff", entier(hasard, LARGEUR), entier(hasard, HAUTEUR), taille, taille);
  }
}

function nuage(toile: CanvasRenderingContext2D, x: number, y: number, largeur: number) {
  rectangle(toile, "#ffffffd0", x, y, largeur, 4);
  rectangle(toile, "#ffffffd0", x + 3, y - 3, largeur - 8, 3);
  rectangle(toile, "#ffffffd0", x + 6, y - 5, Math.floor(largeur / 3), 2);
  rectangle(toile, "#ffffff70", x + 2, y + 4, largeur - 5, 1);
}

function ciel(toile: CanvasRenderingContext2D, hasard: Hasard) {
  bandes(toile, ["#7fb6f2", "#93c4f5", "#a9d2f7", "#c2e0f9", "#dcedfb"]);
  for (let i = 0; i < 13; i++) nuage(toile, entier(hasard, LARGEUR) - 12, 8 + i * 8, 16 + entier(hasard, 18));
}

function grotte(toile: CanvasRenderingContext2D, hasard: Hasard) {
  bandes(toile, ["#8d7f96"]);
  for (let i = 0; i < 60; i++) {
    const [x, y] = [entier(hasard, LARGEUR), entier(hasard, HAUTEUR)];
    rectangle(toile, "#7f7189", x, y, 6 + entier(hasard, 10), 3);
    rectangle(toile, "#a094a8", x, y, 4, 1);
  }
  for (let x = 0; x < LARGEUR; x += 9) {
    const longueur = 5 + entier(hasard, 12);
    for (let i = 0; i < longueur; i++) {
      const largeur = Math.ceil((9 * (longueur - i)) / longueur);
      rectangle(toile, "#5b4e66", x + Math.floor((9 - largeur) / 2), i, largeur, 1);
    }
  }
  vague(toile, "#5b4e66", { sommet: 7, ampleur: 3, periode: 9 });
  for (let i = 0; i < 9; i++) {
    const x = entier(hasard, LARGEUR);
    rectangle(toile, "#8ff0e4", x, HAUTEUR - 11, 2, 6);
    rectangle(toile, "#d6fffa", x, HAUTEUR - 11, 1, 3);
  }
}

function volcan(toile: CanvasRenderingContext2D, hasard: Hasard) {
  bandes(toile, ["#7a3b4a", "#944650", "#b05652", "#cc6d54", "#e58a5a"]);
  for (let i = 0; i < 34; i++) {
    const taille = 1 + entier(hasard, 2);
    rectangle(toile, "#ffd07a", entier(hasard, LARGEUR), entier(hasard, 84), taille, taille);
  }
  for (let y = 0; y < 34; y++) {
    const demi = 9 + y * 1.5;
    rectangle(toile, "#54293a", 80 - demi, HAUTEUR - 40 + y, demi * 2, 1);
  }
  rectangle(toile, "#ffb24d", 72, HAUTEUR - 40, 16, 3);
  rectangle(toile, "#ff8a3c", 76, HAUTEUR - 37, 4, 14);
  vague(toile, "#3d1e2d", { sommet: 12, ampleur: 3, periode: 11 });
  vague(toile, "#ff8a3c", { sommet: 4, ampleur: 1, periode: 6 });
}

const FONDS: Fond[] = [
  { couleur: "#2d8a4b", peindre: foret },
  { couleur: "#2577b8", peindre: ocean },
  { couleur: "#5a3fb0", peindre: ville },
  { couleur: "#c9772a", peindre: desert },
  { couleur: "#4d8fae", peindre: neige },
  { couleur: "#63536f", peindre: grotte },
  { couleur: "#3f7fcb", peindre: ciel },
  { couleur: "#a8403c", peindre: volcan },
];

export const NOMBRE_DE_FONDS = FONDS.length;

const fondDe = (numero: number) => FONDS[numero % FONDS.length];

export const couleurDuFond = (numero: number) => fondDe(numero).couleur;

export function peindreFond(toile: HTMLCanvasElement, numero: number) {
  const contexte = toile.getContext("2d");
  if (contexte) fondDe(numero).peindre(contexte, tirage(numero * 97 + 7));
}
