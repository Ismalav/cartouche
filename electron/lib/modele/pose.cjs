const { valeurA } = require("./courbe.cjs");
const { autourDe, IDENTITE, inverse, mul, point, tourner } = require("./matrices.cjs");

const CACHES = Symbol("caches");
const IMAGES = Symbol("images");

/** Place de chaque os dans le monde, à une image donnée de l'animation. */
function squelette(os, pose, image = 0) {
  const mats = [];
  const faire = (i) => {
    if (mats[i]) return mats[i];
    const x = os[i];
    const piste = pose?.[x.nom];
    const valeur = (k) =>
      x[k].map((d, j) => (k === "t" && piste?.monde ? d : (valeurA(piste?.[k]?.[j], image) ?? d)));
    const echelle = valeur("s");
    const t = valeur("t");
    const rot = piste?.axe && piste.r ? autourDe(valeur("r")) : tourner(valeur("r"));
    const parent = x.parent >= 0 && x.parent !== i ? faire(x.parent) : null;
    const inv = parent && x.ssc ? parent.s.map((q) => 1 / (q || 1)) : [1, 1, 1];
    const l = rot.map((q, j) => (j < 9 ? q * echelle[Math.floor(j / 3)] * inv[j % 3] : t[j - 9]));
    return (mats[i] = { m: parent ? mul(parent.m, l) : l, s: echelle });
  };
  return os.map((_, i) => faire(i).m);
}

/** Les bandes et les éventails de triangles, remis en triangles simples. */
function triangles({ mode, idx }) {
  const tri = [];
  if (mode === 1)
    for (let k = 2; k < idx.length; k++) tri.push(idx[k - 2], idx[k - 1 + (k & 1)], idx[k - (k & 1)]);
  else if (mode === 2) for (let k = 2; k < idx.length; k++) tri.push(idx[0], idx[k - 1], idx[k]);
  else for (let k = 0; k + 2 < idx.length; k += 3) tri.push(idx[k], idx[k + 1], idx[k + 2]);
  return tri;
}

/** Applique la pose : rend des triangles dans le monde, avec leurs attributs. */
function poser({ os, parties }, pose) {
  const repos = squelette(os).map(inverse);
  const monde = squelette(os, pose);
  const peau = monde.map((m, i) => mul(m, repos[i]));
  return parties
    .filter((p) => !pose?.[CACHES]?.has(p.nom))
    .map(({ nom, mat, rang, prio, sommets: s, subs }) => {
      const pos = new Float32Array(s.nb * 3);
      const norm = new Float32Array(s.nb * 3);
      const fait = new Uint8Array(s.nb);
      for (const x of subs) {
        const mats = x.rigide ? monde : peau;
        for (const i of x.idx) {
          if (fait[i]) continue;
          fait[i] = 1;
          const matrice = new Array(12).fill(0);
          let total = 0;
          if (s.os)
            for (let k = 0; k < Math.max(1, s.nOs); k++) {
              const part = s.poids ? s.poids[i * 4 + k] : k ? 0 : 1;
              if (!part) continue;
              const matriceOs = mats[x.os[s.os[i * 4 + k]] ?? 0] ?? IDENTITE;
              total += part;
              for (let j = 0; j < 12; j++) matrice[j] += matriceOs[j] * part;
            }
          const M = total ? matrice.map((q) => q / total) : (mats[x.os[0]] ?? IDENTITE);
          const a = i * 4;
          pos.set(point(M, s.pos[a], s.pos[a + 1], s.pos[a + 2]), i * 3);
          M[9] = M[10] = M[11] = 0;
          const normale = point([...M], s.norm[a], s.norm[a + 1], s.norm[a + 2]);
          const longueur = Math.hypot(...normale) || 1;
          norm.set(
            normale.map((q) => q / longueur),
            i * 3,
          );
        }
      }
      return { nom, mat, rang, prio, pos, norm, coul: s.coul, uv: s.uv, tri: subs.flatMap(triangles) };
    });
}

module.exports = { CACHES, IMAGES, poser, squelette, triangles };
