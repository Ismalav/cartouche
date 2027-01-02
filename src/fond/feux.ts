// Un feu d'artifice : une fusée monte, éclate, et ses étincelles retombent.
type Etincelle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  duree: number;
  couleur: string;
};
type Fusee = { x: number; y: number; cible: number; couleur: string };

const COULEURS = ["#ffd54a", "#ff8fb8", "#7fe9ff", "#fff3c4", "#b9a4ff"];
const ETINCELLES = 190;
const GRAVITE = 0.09;
const FROTTEMENT = 1.5;
/** Secondes entre deux départs. */
const ATTENTE = [0.7, 2];
/** La longueur de la traînée, en secondes. */
const TRAINEE = 0.1;

const entre = (mini: number, maxi: number) => mini + Math.random() * (maxi - mini);
const auHasard = <T>(liste: T[]) => liste[Math.floor(Math.random() * liste.length)];

/** Une boule vue de face : plus d'étincelles au bord qu'au centre. */
function eclater({ x, y, couleur }: Fusee): Etincelle[] {
  const force = entre(0.4, 0.75);
  const seconde = Math.random() < 0.4 ? auHasard(COULEURS) : couleur;
  return Array.from({ length: ETINCELLES }, (_, i) => {
    const angle = entre(0, 2 * Math.PI);
    const vitesse = force * Math.sqrt(1 - entre(0, 1) ** 2) * entre(0.9, 1.05);
    return {
      x,
      y,
      vx: Math.cos(angle) * vitesse,
      vy: Math.sin(angle) * vitesse,
      age: 0,
      duree: entre(1.3, 2.6),
      couleur: i % 3 ? couleur : seconde,
    };
  });
}

/** Les places se comptent en hauteurs de ciel, pour ne pas dépendre de la taille de la fenêtre. */
export function lancerFeux(toile: HTMLCanvasElement) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  const dessin = toile.getContext("2d")!;
  let fusees: Fusee[] = [];
  let etincelles: Etincelle[] = [];
  let prochaine = 0;
  let avant = performance.now() / 1000;
  let demande = 0;

  const trait = (x1: number, y1: number, x2: number, y2: number, h: number) => {
    dessin.beginPath();
    dessin.moveTo(x1 * h, y1 * h);
    dessin.lineTo(x2 * h, y2 * h);
    dessin.stroke();
  };
  const monter = (fusee: Fusee, ecoule: number, h: number) => {
    const vitesse = 0.25 + 1.6 * (fusee.y - fusee.cible);
    fusee.y -= vitesse * ecoule;
    dessin.globalAlpha = 0.8;
    dessin.strokeStyle = "#fff3c4";
    trait(fusee.x, fusee.y, fusee.x, fusee.y + vitesse * 0.06, h);
    if (fusee.y > fusee.cible + 0.01) return true;
    etincelles.push(...eclater(fusee));
    return false;
  };
  const retomber = (e: Etincelle, ecoule: number, h: number) => {
    e.age += ecoule;
    const frein = Math.exp(-FROTTEMENT * ecoule);
    e.vx *= frein;
    e.vy = e.vy * frein + GRAVITE * ecoule;
    e.x += e.vx * ecoule;
    e.y += e.vy * ecoule;
    const reste = 1 - e.age / e.duree;
    if (reste <= 0) return false;
    // Elles scintillent avant de s'éteindre.
    dessin.globalAlpha = reste < 0.35 ? reste * 2 * entre(0.3, 1) : Math.min(1, reste * 1.3);
    dessin.strokeStyle = e.age < 0.12 ? "#fff" : e.couleur;
    trait(e.x, e.y, e.x - e.vx * TRAINEE - 0.001, e.y - e.vy * TRAINEE, h);
    return true;
  };
  const image = () => {
    demande = requestAnimationFrame(image);
    const t = performance.now() / 1000;
    const ecoule = Math.min(0.05, t - avant);
    avant = t;
    const [l, h] = [toile.clientWidth, toile.clientHeight].map((c) => Math.round(c * devicePixelRatio));
    if (toile.width !== l) toile.width = l;
    if (toile.height !== h) toile.height = h;
    dessin.clearRect(0, 0, l, h);
    dessin.globalCompositeOperation = "lighter";
    dessin.lineCap = "round";
    dessin.lineWidth = h * 0.0055;
    if (t > prochaine) {
      prochaine = t + entre(ATTENTE[0], ATTENTE[1]);
      fusees.push({
        x: entre(0.3, 0.97) * (l / h),
        y: 1.05,
        cible: entre(0.18, 0.55),
        couleur: auHasard(COULEURS),
      });
    }
    fusees = fusees.filter((fusee) => monter(fusee, ecoule, h));
    etincelles = etincelles.filter((etincelle) => retomber(etincelle, ecoule, h));
  };
  image();
  return () => cancelAnimationFrame(demande);
}
