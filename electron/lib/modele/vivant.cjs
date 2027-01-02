// Un modèle et ses mouvements, rangés en un seul bloc que la page donne à la carte graphique :
// taille de l'entête, entête en JSON, puis les tableaux de nombres. L'entête dit où commence chacun.
const { inverse, mul } = require("./matrices.cjs");
const { CACHES, IMAGES, squelette, triangles } = require("./pose.cjs");

const NOMBRES_PAR_OS = 12;

/** Range des tableaux l'un derrière l'autre, chacun à une adresse multiple de quatre. */
function rangement() {
  const morceaux = [];
  let taille = 0;
  const ranger = (tableau) => {
    const octets = Buffer.from(tableau.buffer, tableau.byteOffset, tableau.byteLength);
    const vide = Buffer.alloc(-octets.length & 3);
    const place = { debut: taille, nombre: tableau.length };
    morceaux.push(octets, vide);
    taille += octets.length + vide.length;
    return place;
  };
  return { ranger, morceaux };
}

const nombreImages = (pose) => Math.max(1, pose?.[IMAGES] ?? 1);

/** Les matrices de tous les os à chaque image : collés au repos (« peau ») ou pris tels quels. */
function mouvement(os, poses, rigide) {
  const images = poses.flatMap((pose) => Array.from({ length: nombreImages(pose) }, (_, i) => [pose, i]));
  const repos = squelette(os).map(inverse);
  const matrices = new Float32Array(images.length * os.length * NOMBRES_PAR_OS);
  images.forEach(([pose, image], rang) =>
    squelette(os, pose, image).forEach((monde, i) =>
      matrices.set(rigide ? monde : mul(monde, repos[i]), (rang * os.length + i) * NOMBRES_PAR_OS),
    ),
  );
  return matrices;
}

/** La longueur d'un pas complet : ce que le pied le plus ample parcourt au sol, aller et retour. */
function foulee(os, [pose]) {
  const monde = Array.from({ length: nombreImages(pose) }, (_, image) => squelette(os, pose, image));
  const suivis = os.map((_, i) => {
    const [hauteurs, avances] = [10, 11].map((k) => monde.map((matrices) => matrices[i][k]));
    return { bas: Math.min(...hauteurs), ample: Math.max(...avances) - Math.min(...avances) };
  });
  const sommet = Math.max(...suivis.map(({ bas }) => bas));
  return 2 * Math.max(...suivis.filter(({ bas }) => bas < sommet * 0.12).map(({ ample }) => ample), 0);
}

/** Où commence chaque mouvement, une fois tous mis bout à bout. */
function placerSuites(mouvements) {
  let debut = 0;
  return Object.fromEntries(
    Object.entries(mouvements).map(([nom, poses]) => {
      const nombre = poses.reduce((total, pose) => total + nombreImages(pose), 0);
      const suite = { debut, nombre };
      debut += nombre;
      return [nom, suite];
    }),
  );
}

/** Quatre os par sommet, et la part de chacun. Sans os, tout suit le premier de la liste. */
function attaches(s) {
  const os = new Uint8Array(s.nb * 4);
  const poids = new Float32Array(s.nb * 4);
  const parSommet = s.os ? Math.max(1, s.nOs) : 0;
  for (let i = 0; i < s.nb; i++) {
    let total = 0;
    for (let k = 0; k < parSommet; k++) {
      const part = s.poids ? s.poids[i * 4 + k] : k ? 0 : 1;
      os[i * 4 + k] = part ? s.os[i * 4 + k] : 0;
      poids[i * 4 + k] = part;
      total += part;
    }
    if (!total) poids[i * 4] = total = 1;
    for (let k = 0; k < 4; k++) poids[i * 4 + k] /= total;
  }
  return { os, poids };
}

function vivant({ lu, pose, gestes, textures }) {
  const mouvements = { attente: [pose], ...gestes };
  const poses = Object.values(mouvements).flat();
  const { ranger, morceaux } = rangement();
  const visibles = lu.parties.filter((partie) => !pose?.[CACHES]?.has(partie.nom));
  const parties = visibles.map(({ mat, rang, prio, sommets: s, subs }) => {
    const attache = attaches(s);
    return {
      mat,
      rang,
      prio,
      pos: ranger(s.pos),
      norm: ranger(s.norm),
      coul: ranger(s.coul),
      uv: s.uv.map(ranger),
      os: ranger(attache.os),
      poids: ranger(attache.poids),
      subs: subs.map((sub) => ({
        rigide: sub.rigide,
        os: sub.os.length ? sub.os : [0],
        tri: ranger(Uint16Array.from(triangles(sub))),
      })),
    };
  });
  const images = {};
  for (const nom of new Set(visibles.flatMap(({ mat }) => mat.tex.map((t) => t.nom)))) {
    const texture = (textures[nom] ?? textures[nom.replace(/\.tga$/, "")])?.();
    if (texture) images[nom] = { l: texture.l, h: texture.h, px: ranger(texture.px) };
  }
  const entete = {
    suites: placerSuites(mouvements),
    foulee: gestes.marche ? foulee(lu.os, gestes.marche) : 0,
    nombreOs: lu.os.length,
    peau: ranger(mouvement(lu.os, poses, false)),
    monde: visibles.some((p) => p.subs.some((sub) => sub.rigide))
      ? ranger(mouvement(lu.os, poses, true))
      : null,
    parties,
    textures: images,
  };
  const json = Buffer.from(JSON.stringify(entete));
  const complete = Buffer.concat([json, Buffer.alloc(-json.length & 3, " ")]);
  const taille = Buffer.alloc(4);
  taille.writeUInt32LE(complete.length);
  return Buffer.concat([taille, complete, ...morceaux]);
}

module.exports = { vivant };
