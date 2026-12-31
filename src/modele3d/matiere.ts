// Écrit le programme graphique d'une matière. La 3DS mélange ses couleurs en six étages réglables : on
// traduit ces réglages. Même résultat que « preparer » dans electron/lib/rendu.cjs, pour l'image fixe.
import type { Matiere } from "./bloc";

export const OS_MAX = 32;

export const SOMMETS = `#version 300 es
layout(location=0) in vec4 pos; layout(location=1) in vec4 norm; layout(location=2) in vec4 coul;
layout(location=3) in vec4 uv0; layout(location=4) in vec4 uv1; layout(location=5) in vec4 uv2;
layout(location=6) in vec4 os; layout(location=7) in vec4 poids;
uniform mat4x3 squelette[${OS_MAX}];
uniform mat3 vue;
uniform vec4 cadre;
uniform float profondeur;
out vec3 vNorm; out vec4 vCoul; out vec2 vUv0, vUv1, vUv2;
void main() {
  mat4x3 m = squelette[int(os.x)] * poids.x + squelette[int(os.y)] * poids.y
    + squelette[int(os.z)] * poids.z + squelette[int(os.w)] * poids.w;
  vec3 p = vue * (m * vec4(pos.xyz, 1.));
  vNorm = vue * normalize(mat3(m) * norm.xyz);
  vCoul = coul; vUv0 = uv0.xy; vUv1 = uv1.xy; vUv2 = uv2.xy;
  gl_Position = vec4((p.xy - cadre.xy) * cadre.zw, -p.z * profondeur, 1.);
}`;

const reel = (x: number) => (Number.isInteger(x) ? x + "." : String(x));

const couleur = (c: number) =>
  `vec4(${[c & 255, (c >>> 8) & 255, (c >>> 16) & 255, c >>> 24].map((x) => reel(x / 255)).join(", ")})`;

/** Le mélange de trois valeurs, d'après le numéro de l'opération. */
const melanger = (mode: number, a: string, b: string, c: string) =>
  ({
    1: `${a} * ${b}`,
    2: `${a} + ${b}`,
    3: `${a} + ${b} - 0.5`,
    4: `mix(${b}, ${a}, ${c})`,
    5: `${a} - ${b}`,
    8: `${a} * ${b} + ${c}`,
    9: `min(${a} + ${b}, 1.) * ${c}`,
  })[mode] ?? a;

const SCALAIRE = 6;
const SCALAIRE_ALPHA = 7;

const quartets = (x: number, places: number[], masque = 15) => places.map((place) => (x >>> place) & masque);

/** 0 à 2 : lumières ; 3 à 5 : images ; 13 : réserve ; 14 : constante ; 15 : étage précédent. */
const SOURCES: Record<number, string> = {
  0: "lum0",
  1: "vec4(1.)",
  2: "lum2",
  3: "tex0",
  4: "tex1",
  5: "tex2",
  13: "reserve",
  14: "constante",
  15: "sortie",
};

function valeurCouleur(source: number, operande: number) {
  const lue = SOURCES[source] ?? "vec4(0.)";
  const canal = operande < 2 ? "rgb" : operande < 4 ? "aaa" : ["rrr", "ggg", "bbb"][(operande >> 2) - 1];
  // Une seule teinte de la lumière principale règle un effet animé du jeu : il reste au repos.
  const valeur = operande > 3 && !source ? "vec3(0.)" : `${lue}.${canal ?? "rgb"}`;
  return operande & 1 ? `(1. - ${valeur})` : valeur;
}

function valeurAlpha(source: number, operande: number) {
  const valeur =
    operande > 1 && !source ? "0." : `${SOURCES[source] ?? "vec4(0.)"}.${"argb"[operande >> 1] ?? "a"}`;
  return operande & 1 ? `(1. - ${valeur})` : valeur;
}

function etage(mat: Matiere, i: number) {
  const { src, op, mode, coul, k } = mat.etages[i];
  const operandes = quartets(op, [0, 4, 8]);
  const [a, b, c] = quartets(src, [0, 4, 8]).map((source, j) => valeurCouleur(source, operandes[j]));
  const operandesAlpha = quartets(op, [12, 16, 20], 7);
  const alphas = quartets(src, [16, 20, 24]).map((source, j) => valeurAlpha(source, operandesAlpha[j]));
  const modeCouleur = mode & 15;
  const melange =
    modeCouleur === SCALAIRE || modeCouleur === SCALAIRE_ALPHA
      ? `vec3(4. * dot(${a} - 0.5, ${b} - 0.5))`
      : `(${melanger(modeCouleur, a, b, c)}) * ${reel(1 << (k & 3))}`;
  const alpha = `(${melanger((mode >>> 16) & 15, alphas[0], alphas[1], alphas[2])}) * ${reel(1 << ((k >>> 16) & 3))}`;
  const garde = (decalage: number) => i < 4 && (mat.garder >>> (decalage + i)) & 1;
  return `
  constante = ${couleur(mat.consts[mat.choix[i]] ?? coul)};
  sortie = clamp(vec4(${melange}, ${alpha}), 0., 1.);
  ${garde(8) ? "reserve.rgb = sortie.rgb;" : ""}${garde(12) ? "reserve.a = sortie.a;" : ""}`;
}

function lectureImage(mat: Matiere, i: number, existe: boolean) {
  const texture = mat.tex[i];
  if (!texture || !existe) return `vec4 tex${i} = vec4(${texture ? "1." : "0."});`;
  const source = mat.sources[i];
  const place = texture.genre === 2 || source === 4 ? "n.xy * 0.5 + 0.5" : `vUv${source < 3 ? source : 0}`;
  const c = Math.cos(texture.r);
  const s = Math.sin(texture.r);
  const { sx, sy, tx, ty } = texture;
  return `
  vec2 p${i} = ${place};
  p${i} = vec2(
    ${reel(sx)} * (${reel(c)} * p${i}.x - (${reel(s)}) * p${i}.y + ${reel(0.5 * (s - c + 1) - tx)}),
    ${reel(sy)} * (${reel(s)} * p${i}.x + (${reel(c)}) * p${i}.y + ${reel(0.5 * (1 - s - c) - ty)}));
  vec4 tex${i} = texture(img${i}, vec2(p${i}.x, 1. - p${i}.y));`;
}

const COMPARER = ["false", "true", "==", "!=", "<", "<=", ">", ">="];

/** Les points trop transparents que la matière ne dessine pas. */
function seuil({ alpha }: Matiere) {
  if (!(alpha & 1)) return "";
  const comparaison = COMPARER[(alpha >> 4) & 7];
  if (comparaison === "true") return "";
  if (comparaison === "false") return "discard;";
  return `if (!(floor(sortie.a * 255. + 0.5) ${comparaison} ${reel((alpha >> 8) & 255)})) discard;`;
}

export const transparente = (mat: Matiere) => mat.melange >>> 16 !== 0x0101;

export function points(mat: Matiere, existe: (nom: string) => boolean) {
  return `#version 300 es
precision highp float;
uniform sampler2D img0, img1, img2;
in vec3 vNorm; in vec4 vCoul; in vec2 vUv0, vUv1, vUv2;
out vec4 rendu;
const vec3 LAMPE = normalize(vec3(-0.45, 0.75, 0.6));
void main() {
  vec3 n = normalize(vNorm);
  ${mat.faces ? "" : "if (n.z < 0.) n = -n;"}
  float jour = clamp((dot(n, LAMPE) + 0.05) / 0.3, 0., 1.);
  float bord = pow(clamp(1. - n.z, 0., 1.), 4.) * 0.45 * jour;
  vec4 lum0 = vec4(vCoul.rgb, bord), lum2 = vec4(jour, bord, jour, 1.);
  ${[0, 1, 2].map((i) => lectureImage(mat, i, !!mat.tex[i] && existe(mat.tex[i].nom))).join("\n  ")}
  vec4 sortie = vec4(0.), constante, reserve = ${couleur(mat.tampon)};
  ${mat.etages.map((_, i) => etage(mat, i)).join("\n")}
  ${seuil(mat)}
  rendu = ${transparente(mat) ? "sortie" : "vec4(sortie.rgb, 1.)"};
}`;
}
