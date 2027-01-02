// Dessine un modèle animé avec la carte graphique.
import type { Bloc, Geste, Matiere, Suite } from "./bloc";
import { points, SOMMETS, transparente } from "./matiere";

const IMAGES_PAR_SECONDE = 30;
const NOMBRES_PAR_OS = 12;
/** Images de fondu quand un mouvement en remplace un autre. */
const FONDU = 6;
/** Le même angle que l'image fixe (electron/lib/rendu.cjs). */
const TOUR = 0.6;
const HAUTEUR = 0.16;
/** Pour trouver la place du modèle : taille de l'essai, et moments de l'animation regardés. */
const ESSAI = 160;
const MOMENTS = 6;

type Gl = WebGL2RenderingContext;
/** Deux images de l'animation, et la part de la seconde. */
type Moment = { avant: number; apres: number; part: number };
/** Le milieu de la toile, et combien de demi-toiles fait une unité du modèle. */
type Cadre = { x: number; y: number; zoomX: number; zoomY: number };
/** La place du modèle : son milieu, sa demi-largeur et sa demi-hauteur. */
type Place = { x: number; y: number; large: number; haut: number };

/** Lance la fabrication d'un programme, sans l'attendre : la carte graphique en fait plusieurs à la fois. */
function programme(gl: Gl, sommets: string, fragments: string) {
  const cree = gl.createProgram()!;
  for (const [genre, source] of [
    [gl.VERTEX_SHADER, sommets],
    [gl.FRAGMENT_SHADER, fragments],
  ] as const) {
    const shader = gl.createShader(genre)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(cree, shader);
  }
  gl.linkProgram(cree);
  return cree;
}

const pause = (ms: number) => new Promise((suite) => setTimeout(suite, ms));

/** Attend que tous soient prêts en laissant la page répondre. */
async function finir(gl: Gl, programmes: WebGLProgram[]) {
  const suivi = gl.getExtension("KHR_parallel_shader_compile");
  const pret = (un: WebGLProgram) => !suivi || gl.getProgramParameter(un, suivi.COMPLETION_STATUS_KHR);
  while (!gl.isContextLost() && !programmes.every(pret)) await pause(8);
}

function verifier(gl: Gl, cree: WebGLProgram) {
  if (!gl.getProgramParameter(cree, gl.LINK_STATUS))
    throw new Error(
      gl
        .getAttachedShaders(cree)!
        .map((s) => gl.getShaderInfoLog(s))
        .join("\n"),
    );
}

function envoyerTextures(gl: Gl, bloc: Bloc) {
  const textures: Record<string, WebGLTexture> = {};
  for (const [nom, { l, h, px }] of Object.entries(bloc.textures)) {
    textures[nom] = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, textures[nom]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, l, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  return textures;
}

function envoyerPartie(gl: Gl, partie: Bloc["parties"][number]) {
  const attributs = gl.createVertexArray()!;
  gl.bindVertexArray(attributs);
  const { pos, norm, coul, uv, os, poids } = partie;
  [pos, norm, coul, ...uv, os, poids].forEach((valeurs, i) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, valeurs, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, valeurs === os ? gl.UNSIGNED_BYTE : gl.FLOAT, false, 0, 0);
  });
  const subs = partie.subs.map((sub) => {
    const triangles = gl.createBuffer()!;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, triangles);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, sub.tri, gl.STATIC_DRAW);
    return { ...sub, triangles };
  });
  return { attributs, subs };
}

/** Les réglages de la console et ceux de WebGL se suivent dans le même ordre. */
function regler(gl: Gl, mat: Matiere) {
  const comparer = [gl.NEVER, gl.ALWAYS, gl.EQUAL, gl.NOTEQUAL, gl.LESS, gl.LEQUAL, gl.GREATER, gl.GEQUAL];
  const facteurs = [
    gl.ZERO,
    gl.ONE,
    gl.SRC_COLOR,
    gl.ONE_MINUS_SRC_COLOR,
    gl.DST_COLOR,
    gl.ONE_MINUS_DST_COLOR,
    gl.SRC_ALPHA,
    gl.ONE_MINUS_SRC_ALPHA,
  ];
  const poser = [gl.KEEP, gl.ZERO, gl.REPLACE, gl.INCR, gl.DECR, gl.INVERT];
  const activer = (quoi: number, oui: boolean) => (oui ? gl.enable(quoi) : gl.disable(quoi));
  const melange = transparente(mat);
  activer(gl.CULL_FACE, mat.faces > 0);
  gl.cullFace(mat.faces === 1 ? gl.FRONT : gl.BACK);
  activer(gl.BLEND, melange);
  activer(gl.POLYGON_OFFSET_FILL, melange);
  const devant = facteurs[(mat.melange >>> 16) & 15] ?? gl.ONE;
  const derriere = facteurs[(mat.melange >>> 20) & 15] ?? gl.ZERO;
  // Une lumière s'ajoute au décor sans le cacher : la transparence de la page ne change pas.
  const couvre = derriere === gl.ONE_MINUS_SRC_ALPHA;
  gl.blendFuncSeparate(devant, derriere, couvre ? gl.ONE : gl.ZERO, couvre ? derriere : gl.ONE);
  activer(gl.STENCIL_TEST, !!(mat.pochoir & 1));
  gl.stencilFunc(comparer[(mat.pochoir >>> 4) & 7], (mat.pochoir >>> 16) & 255, mat.pochoir >>> 24);
  gl.stencilOp(gl.KEEP, gl.KEEP, poser[(mat.poser >>> 8) & 7] ?? gl.KEEP);
  const visible = !!(mat.profondeur & 0xf00);
  gl.colorMask(visible, visible, visible, visible);
  gl.depthMask(!!(mat.profondeur & 0x1000));
}

function brancherImages(gl: Gl, mat: Matiere, textures: Record<string, WebGLTexture>) {
  const boucles = [gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE, gl.REPEAT, gl.MIRRORED_REPEAT];
  mat.tex.slice(0, 3).forEach(({ nom, u, v }, i) => {
    if (!textures[nom]) return;
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, textures[nom]);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, boucles[u] ?? gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, boucles[v] ?? gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  });
}

function matriceDeVue(tour: number) {
  const [a, b] = [Math.cos(tour), Math.sin(tour)];
  const [c, d] = [Math.cos(HAUTEUR), Math.sin(HAUTEUR)];
  return [a, d * b, -c * b, 0, c, d, b, -d * a, c * a];
}

/** Rayon d'une sphère qui contient tout le modèle, même en mouvement. */
function rayonDe({ peau }: Bloc, parties: Bloc["parties"]) {
  let rayon = 1;
  for (const { pos } of parties)
    for (let i = 0; i < pos.length; i += 4)
      rayon = Math.max(rayon, Math.hypot(pos[i], pos[i + 1], pos[i + 2]));
  let ecart = 0;
  for (let i = 0; i < peau.length; i += NOMBRES_PAR_OS)
    ecart = Math.max(ecart, Math.hypot(peau[i + 9], peau[i + 10], peau[i + 11]));
  return 2 * rayon + ecart;
}

/** Un instant d'un mouvement. Au bout, il reprend du début. */
function momentDe({ debut, nombre }: Suite, image: number): Moment {
  const avant = Math.floor(image) % nombre;
  return { avant: debut + avant, apres: debut + ((avant + 1) % nombre), part: image - Math.floor(image) };
}

/** Joue l'attente ou la marche en boucle, et chaque geste une fois par-dessus. */
function creerLecteur(suites: Bloc["suites"]) {
  let boucle = suites.attente;
  let suite = boucle;
  let debut = 0;
  let quittee: number | null = null;
  let vue = suite.debut;
  const passerA = (suivante: Suite, secondes: number) => {
    [suite, debut, quittee] = [suivante, secondes, vue];
  };
  return {
    marcher: (oui: boolean, secondes: number) => {
      const voulue = (oui && suites.marche) || suites.attente;
      if (voulue === boucle) return;
      boucle = voulue;
      passerA(boucle, secondes);
    },
    jouer: (geste: Geste, secondes: number) => {
      const suivante = suites[geste];
      if (suivante) passerA(suivante, secondes);
      return suivante ? suivante.nombre / IMAGES_PAR_SECONDE : 0;
    },
    moment: (secondes: number): Moment => {
      if (suite !== boucle && (secondes - debut) * IMAGES_PAR_SECONDE >= suite.nombre - 1)
        passerA(boucle, secondes);
      const image = (secondes - debut) * IMAGES_PAR_SECONDE;
      const moment = momentDe(suite, image);
      if (quittee !== null && image < FONDU)
        return { avant: quittee, apres: moment.avant, part: image / FONDU };
      vue = moment.avant;
      return moment;
    },
  };
}

/** À retirer de « tour » pour voir le modèle de face. */
export const DE_FACE = -TOUR;

export async function preparer(toile: HTMLCanvasElement, bloc: Bloc) {
  const gl = toile.getContext("webgl2", { stencil: true, antialias: true, powerPreference: "low-power" });
  if (!gl) throw new Error("WebGL 2 absent");
  const textures = envoyerTextures(gl, bloc);
  const triees = [...bloc.parties].sort((a, b) => a.rang - b.rang || a.prio - b.prio);
  const programmes = new Map<string, WebGLProgram>();
  const sources = triees.map(({ mat }) => points(mat, (nom) => !!textures[nom]));
  for (const source of sources)
    if (!programmes.has(source)) programmes.set(source, programme(gl, SOMMETS, source));
  await finir(gl, [...programmes.values()]);
  const parties = triees.map((partie, rang) => {
    const { mat } = partie;
    const lie = programmes.get(sources[rang])!;
    verifier(gl, lie);
    const uniforme = (nom: string) => gl.getUniformLocation(lie, nom);
    gl.useProgram(lie);
    [0, 1, 2].forEach((i) => gl.uniform1i(uniforme("img" + i), i));
    return {
      ...envoyerPartie(gl, partie),
      mat,
      programme: lie,
      squelette: uniforme("squelette"),
      vue: uniforme("vue"),
      cadre: uniforme("cadre"),
      profondeur: uniforme("profondeur"),
    };
  });
  const profondeur = 1 / rayonDe(bloc, bloc.parties);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.polygonOffset(-1, -4);

  /** Les os d'un morceau, entre deux images de l'animation. */
  const os = (liste: number[], rigide: boolean, { avant, apres, part }: Moment) => {
    const source = rigide && bloc.monde ? bloc.monde : bloc.peau;
    const valeurs = new Float32Array(liste.length * NOMBRES_PAR_OS);
    liste.forEach((unOs, i) => {
      const a = (avant * bloc.nombreOs + unOs) * NOMBRES_PAR_OS;
      const b = (apres * bloc.nombreOs + unOs) * NOMBRES_PAR_OS;
      for (let k = 0; k < NOMBRES_PAR_OS; k++)
        valeurs[i * NOMBRES_PAR_OS + k] = source[a + k] * (1 - part) + source[b + k] * part;
    });
    return valeurs;
  };

  const peindre = (moment: Moment, tour: number, cadre: Cadre) => {
    gl.viewport(0, 0, toile.width, toile.height);
    gl.colorMask(true, true, true, true);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    for (const partie of parties) {
      gl.useProgram(partie.programme);
      gl.uniformMatrix3fv(partie.vue, false, matriceDeVue(tour));
      gl.uniform4f(partie.cadre, cadre.x, cadre.y, cadre.zoomX, cadre.zoomY);
      gl.uniform1f(partie.profondeur, profondeur);
      gl.bindVertexArray(partie.attributs);
      regler(gl, partie.mat);
      brancherImages(gl, partie.mat, textures);
      for (const sub of partie.subs) {
        gl.uniformMatrix4x3fv(partie.squelette, false, os(sub.os, sub.rigide, moment));
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sub.triangles);
        gl.drawElements(gl.TRIANGLES, sub.tri.length, gl.UNSIGNED_SHORT, 0);
      }
    }
  };

  /** Ce que le modèle occupe vraiment : ses effets de gaz ou de feu sont bien plus grands que ce qu'on en voit. */
  const mesurer = ({ x: milieuX, y: milieuY, large, haut }: Place): Place => {
    const demi = 1.08 * Math.max(large, haut);
    const depart = { x: milieuX, y: milieuY, zoomX: 1 / demi, zoomY: 1 / demi };
    const bornes = { gauche: ESSAI, droite: -1, bas: ESSAI, haut: -1 };
    const lus = new Uint8Array(ESSAI * ESSAI * 4);
    const { attente } = bloc.suites;
    for (let essai = 0; essai < MOMENTS; essai++) {
      peindre(momentDe(attente, (essai * attente.nombre) / MOMENTS), TOUR, depart);
      gl.readPixels(0, 0, ESSAI, ESSAI, gl.RGBA, gl.UNSIGNED_BYTE, lus);
      for (let y = 0; y < ESSAI; y++)
        for (let x = 0; x < ESSAI; x++) {
          if (lus[(y * ESSAI + x) * 4 + 3] < 8) continue;
          bornes.gauche = Math.min(bornes.gauche, x);
          bornes.droite = Math.max(bornes.droite, x + 1);
          bornes.bas = Math.min(bornes.bas, y);
          bornes.haut = Math.max(bornes.haut, y + 1);
        }
    }
    if (bornes.droite < 0) throw new Error("Modèle vide");
    const pas = (2 * demi) / ESSAI;
    return {
      x: milieuX + ((bornes.gauche + bornes.droite - ESSAI) / 2) * pas,
      y: milieuY + ((bornes.bas + bornes.haut - ESSAI) / 2) * pas,
      large: ((bornes.droite - bornes.gauche) / 2) * pas,
      haut: ((bornes.haut - bornes.bas) / 2) * pas,
    };
  };
  toile.width = toile.height = ESSAI;
  // Le premier essai voit tout de loin, les suivants se rapprochent pour être précis.
  let place: Place = { x: 0, y: 0, large: 1 / profondeur, haut: 1 / profondeur };
  for (let essai = 0; essai < 3; essai++) place = mesurer(place);

  const lecteur = creerLecteur(bloc.suites);
  return {
    /** Rend la durée du geste en secondes, ou 0 si le jeu ne le donne pas. */
    jouer: lecteur.jouer,
    marcher: lecteur.marcher,
    /** La taille du modèle, et sa vitesse de marche par seconde, dans la même unité. 0 : il ne marche pas. */
    hauteur: 2 * place.haut,
    allure: bloc.suites.marche ? (bloc.foulee * IMAGES_PAR_SECONDE) / bloc.suites.marche.nombre : 0,
    /** Le modèle remplit la toile, posé en bas. « marge » : la part laissée libre de chaque côté. */
    dessiner: (secondes: number, tour: number, marge: number) => {
      const utile = 1 - 2 * marge;
      const echelle = utile * Math.min(toile.width / place.large, toile.height / place.haut);
      const zoomX = echelle / toile.width;
      const zoomY = echelle / toile.height;
      const y = place.y - place.haut + utile / zoomY;
      peindre(lecteur.moment(secondes), TOUR + tour, { x: place.x, y, zoomX, zoomY });
    },
    fermer: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
}
