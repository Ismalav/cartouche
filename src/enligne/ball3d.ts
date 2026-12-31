// La Ball en 3D : une forme décrite par ses distances, que la carte graphique suit rayon par rayon.
// Le couvercle tourne sur une charnière à l'arrière : elle s'ouvre donc par l'avant.

const SOMMETS = `#version 300 es
void main() {
  gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0);
}`;

const FRAGMENTS = `#version 300 es
precision highp float;
uniform float cote;
uniform mat3 tour;
uniform float ouverture;
uniform float lueur;
uniform bool pixel;
uniform vec3 teinte;
out vec4 sortie;

const float EPAISSEUR = 0.07;
const float VUE = 2.6;
const float RECUL = 7.0;
const float COUVERCLE = 1.0, FOND = 2.0, SOCLE = 3.0, BAGUE = 4.0, COEUR = 5.0, LUMIERE = 6.0;

mat2 tourne(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }
float adouci(float a, float b, float r) {
  vec2 u = max(vec2(r + a, r + b), 0.0);
  return min(-r, max(a, b)) + length(u);
}
vec2 proche(vec2 a, vec2 b) { return a.x < b.x ? a : b; }

/** Une demi-coque creuse, avec une gorge le long du bord. */
float demiCoque(vec3 p) {
  float gorge = 0.022 * (1.0 - smoothstep(0.1, 0.125, p.y));
  float coque = abs(length(p) - 1.0 + EPAISSEUR * 0.5 + gorge) - EPAISSEUR * 0.5;
  return adouci(coque, 0.012 - p.y, 0.018);
}
float pastille(vec3 p, float rayon, float avant) {
  return adouci(length(p.xy) - rayon, abs(p.z - avant + 0.12) - 0.12, 0.022);
}
vec3 dansLeCouvercle(vec3 p) {
  p.z += 0.97;
  p.yz = tourne(ouverture) * p.yz;
  p.z -= 0.97;
  return p;
}
vec2 scene(vec3 p) {
  vec3 c = dansLeCouvercle(p);
  vec2 d = vec2(demiCoque(c), COUVERCLE);
  d = proche(d, vec2(demiCoque(vec3(p.x, -p.y, p.z)), FOND));
  d = proche(d, vec2(pastille(c, 0.3, 1.02), SOCLE));
  d = proche(d, vec2(pastille(c, 0.205, 1.06), BAGUE));
  d = proche(d, vec2(pastille(c, 0.125, 1.085), COEUR));
  return proche(d, vec2(max(length(p) - 0.9, abs(p.y + 0.06) - 0.012), LUMIERE));
}
vec3 normale(vec3 p) {
  vec2 e = vec2(0.0012, -0.0012);
  return normalize(e.xyy * scene(p + e.xyy).x + e.yyx * scene(p + e.yyx).x +
                   e.yxy * scene(p + e.yxy).x + e.xxx * scene(p + e.xxx).x);
}

/** Le studio qui se reflète : un ciel sombre, une grande fenêtre et un néon sur le côté. */
vec3 studio(vec3 d) {
  vec3 c = mix(vec3(0.03, 0.03, 0.06), vec3(0.3, 0.33, 0.48), smoothstep(-0.4, 1.0, d.y));
  vec3 vers = normalize(vec3(-0.55, 0.75, 0.6));
  vec3 cotes = normalize(cross(vec3(0, 1, 0), vers));
  vec2 f = vec2(dot(d, cotes), dot(d, cross(vers, cotes)));
  vec2 bords = smoothstep(vec2(0.36, 0.28), vec2(0.28, 0.2), abs(f));
  float croisillon = smoothstep(0.008, 0.024, abs(f.x)) * smoothstep(0.008, 0.024, abs(f.y));
  c += 3.2 * bords.x * bords.y * mix(0.45, 1.0, croisillon) * step(0.0, dot(d, vers));
  float neon = smoothstep(0.8, 0.95, d.x) * smoothstep(0.75, 0.2, abs(d.y));
  return c + neon * (teinte * 1.4 + 0.5);
}

vec3 matiere(float quoi, vec3 p, vec3 n, vec3 oeil) {
  vec3 local = quoi == FOND ? vec3(p.x, -p.y, p.z) : dansLeCouvercle(p);
  bool dedans = quoi <= FOND && length(local) < 1.0 - EPAISSEUR * 0.6;
  float bande = quoi <= FOND ? 1.0 - smoothstep(0.108, 0.114, local.y) : 0.0;
  vec3 reflet = studio(reflect(-oeil, n));
  float bord = pow(1.0 - max(dot(n, oeil), 0.0), 5.0);
  float jour = 0.24 + 0.26 * n.y + 0.95 * max(dot(n, normalize(vec3(-0.5, 0.8, 0.65))), 0.0);
  if (quoi == LUMIERE) return mix(vec3(1.6), teinte * 2.0, smoothstep(0.1, 0.95, length(p.xz))) * (0.25 + lueur);
  if (dedans) {
    float anneaux = 0.75 + 0.25 * smoothstep(-0.2, 0.2, sin(local.y * 46.0));
    float pres = smoothstep(1.6, 0.0, length(p));
    return vec3(0.07, 0.07, 0.1) * jour + reflet * 0.09 + (teinte + 0.03) * lueur * anneaux * (0.1 + 0.8 * pres);
  }
  if (quoi == COEUR) return (teinte + 0.06) * (0.8 * jour + 2.2 * lueur) + reflet * (0.06 + bord);
  if (quoi == BAGUE) return vec3(0.78, 0.8, 0.86) * jour + reflet * (0.1 + 0.8 * bord);
  if (quoi == SOCLE) return vec3(0.02) + reflet * 0.35;
  vec3 laque = quoi == COUVERCLE ? teinte : vec3(0.8, 0.82, 0.88);
  vec3 brillant = laque * jour * (quoi == COUVERCLE ? 1.1 : 1.0) + reflet * (0.1 + 0.8 * bord);
  return mix(brillant, vec3(0.02) + reflet * 0.35, bande);
}

float ombre(vec3 p, vec3 n) {
  float o = 0.0;
  for (float i = 1.0; i < 4.0; i++) o += (i * 0.07 - scene(p + n * i * 0.07).x) / exp2(i);
  return clamp(1.0 - 3.0 * o, 0.0, 1.0);
}

void main() {
  vec2 xy = (gl_FragCoord.xy / cote * 2.0 - 1.0) * VUE;
  mat3 camera = mat3(1, 0, 0, 0, cos(0.26), -sin(0.26), 0, sin(0.26), cos(0.26));
  vec3 depart = transpose(tour) * (camera * vec3(xy * 0.12, RECUL));
  vec3 sens = transpose(tour) * (camera * normalize(vec3(xy * 0.88, -RECUL)));
  float grain = VUE * 2.0 / cote;
  float loin = RECUL - 2.6, plusPres = 1.0;
  vec2 d = vec2(1.0);
  for (int i = 0; i < 90 && loin < RECUL + 2.6; i++) {
    d = scene(depart + sens * loin);
    plusPres = min(plusPres, d.x);
    if (d.x < 0.0008) break;
    loin += d.x * 0.85;
  }
  // Le bord se fond sur un pixel ; en pixel art, il devient un trait noir.
  if (d.x >= 0.002) {
    float voile = pixel ? step(plusPres, grain) : smoothstep(grain, 0.0, plusPres);
    sortie = vec4(vec3(0.02), 1.0) * voile * (pixel ? 1.0 : 0.6);
    return;
  }
  vec3 p = depart + sens * loin;
  vec3 n = normale(p);
  // La lumière du studio reste en place quand la Ball tourne.
  vec3 c = matiere(d.y, p, n, -sens);
  if (tour != mat3(1)) {
    vec3 reflet = studio(reflect(sens, n));
    vec3 vrai = studio(tour * reflect(sens, n));
    float jour = max(dot(tour * n, normalize(vec3(-0.5, 0.8, 0.65))), 0.0);
    float jourLocal = max(dot(n, normalize(vec3(-0.5, 0.8, 0.65))), 0.0);
    c = max(c + (vrai - reflet) * 0.1, 0.0) * (0.45 + jour) / (0.45 + jourLocal);
  }
  c *= mix(0.45, 1.0, ombre(p, n));
  c = pow(c / (1.0 + 0.22 * c), vec3(1.0 / 2.2));
  // Peu de tons, sans changer la teinte.
  float clarte = max(max(c.r, c.g), max(c.b, 0.01));
  if (pixel) c *= max(1.0, floor(clarte * 6.0 + 0.5)) / 6.0 / clarte;
  sortie = vec4(min(c, 1.0), 1.0);
}`;

/** Largeur de la toile. En pixel art, la Ball y tient sur une quarantaine de pixels. */
const COTE = 960;
const COTE_PIXEL = 108;

/** « ouverture » et « tour » en radians, « lueur » de 0 à 1. */
export type PoseDeBall = { ouverture: number; lueur: number; tour: [x: number, y: number, z: number] };

function matriceDuTour([x, y, z]: PoseDeBall["tour"]) {
  const [a, b, c, d, e, f] = [x, y, z].flatMap((angle) => [Math.cos(angle), Math.sin(angle)]);
  // Colonnes de Rz · Rx · Ry.
  return [
    e * c - f * b * d,
    f * c + e * b * d,
    -a * d,
    -f * a,
    e * a,
    b,
    e * d + f * b * c,
    f * d - e * b * c,
    a * c,
  ];
}

const composante = (valeur: number) => (valeur / 255) ** 2.2;

export function creerBall(toile: HTMLCanvasElement, pixel: boolean) {
  const gl = toile.getContext("webgl2", { premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  toile.width = toile.height = pixel ? COTE_PIXEL : COTE;
  const programme = gl.createProgram()!;
  for (const [genre, source] of [
    [gl.VERTEX_SHADER, SOMMETS],
    [gl.FRAGMENT_SHADER, FRAGMENTS],
  ] as const) {
    const shader = gl.createShader(genre)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(programme, shader);
  }
  gl.linkProgram(programme);
  if (!gl.getProgramParameter(programme, gl.LINK_STATUS)) {
    console.error("Ball :", ...gl.getAttachedShaders(programme)!.map((s) => gl.getShaderInfoLog(s)));
    return null;
  }
  gl.useProgram(programme);
  const uniforme = (nom: string) => gl.getUniformLocation(programme, nom);
  const [tour, ouverture, lueur] = ["tour", "ouverture", "lueur"].map(uniforme);
  const [rouge, vert, bleu] = getComputedStyle(toile)
    .color.match(/[\d.]+/g)!
    .map(Number);
  gl.uniform3f(uniforme("teinte"), composante(rouge), composante(vert), composante(bleu));
  gl.uniform1f(uniforme("cote"), toile.width);
  gl.uniform1i(uniforme("pixel"), +pixel);
  gl.viewport(0, 0, toile.width, toile.height);
  return {
    dessiner: (pose: PoseDeBall) => {
      gl.uniformMatrix3fv(tour, false, matriceDuTour(pose.tour));
      gl.uniform1f(ouverture, pose.ouverture);
      gl.uniform1f(lueur, pose.lueur);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    fermer: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
}
