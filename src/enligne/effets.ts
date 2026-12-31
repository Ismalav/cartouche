// Les lumières de l'animation d'échange : poussières, tunnel, éclats et rayons, dessinés sur une toile.

export type Moment = "attente" | "adieu" | "rentre" | "envol" | "croise" | "chute" | "ouvre" | "arrive";

type Grain = { x: number; y: number; vx: number; vy: number; taille: number; vie: number; age: number };
type Pinceau = CanvasRenderingContext2D;
type Cadre = { largeur: number; hauteur: number; couleur: string };

/** Le thème pixel dessine sur une petite toile, agrandie sans lissage. */
const REDUCTION_PIXEL = 5;
const TRAITS_DU_TUNNEL = 150;
const RAYONS = 14;
/** Hauteur du sol, où se posent les Ball. */
const SOL = 0.66;

const hasard = (min: number, max: number) => min + Math.random() * (max - min);

const poussiere = ({ largeur, hauteur }: Cadre): Grain => ({
  x: hasard(0, largeur),
  y: hauteur * hasard(0.3, 1.05),
  vx: hasard(-6, 6),
  vy: -hauteur * hasard(0.02, 0.07),
  taille: hauteur * hasard(0.001, 0.004),
  vie: hasard(2, 5),
  age: 0,
});

function eclat({ largeur, hauteur }: Cadre): Grain {
  const angle = hasard(0, Math.PI * 2);
  const force = hauteur * hasard(0.15, 0.95);
  return {
    x: largeur / 2,
    y: hauteur * SOL,
    vx: Math.cos(angle) * force,
    vy: Math.sin(angle) * force,
    taille: hauteur * hasard(0.003, 0.009),
    vie: hasard(0.5, 1.3),
    age: 0,
  };
}

/** Une lumière qui quitte le Pokémon pour rejoindre sa Ball. */
function aspiration({ largeur, hauteur }: Cadre): Grain {
  const vie = hasard(0.25, 0.6);
  const x = largeur / 2 + hauteur * hasard(-0.3, 0.3);
  const y = hauteur * hasard(0.15, 0.6);
  return {
    x,
    y,
    vx: (largeur / 2 - x) / vie,
    vy: (hauteur * SOL - y) / vie,
    taille: hauteur * hasard(0.002, 0.006),
    vie,
    age: 0,
  };
}

const trainee = ({ largeur, hauteur }: Cadre): Grain => ({
  x: largeur / 2 + hauteur * hasard(-0.05, 0.05),
  y: hauteur * hasard(0, SOL),
  vx: hauteur * hasard(-0.05, 0.05),
  vy: hauteur * hasard(0.1, 0.5),
  taille: hauteur * hasard(0.002, 0.006),
  vie: hasard(0.3, 0.8),
  age: 0,
});

function peindreGrains(pinceau: Pinceau, grains: Grain[], secondes: number, plusPetit: number) {
  for (const grain of grains) {
    grain.age += secondes;
    grain.x += grain.vx * secondes;
    grain.y += grain.vy * secondes;
    pinceau.globalAlpha = Math.max(0, Math.sin(Math.PI * Math.min(1, grain.age / grain.vie)));
    const cote = Math.max(plusPetit, grain.taille * 2);
    pinceau.fillRect(grain.x - cote / 2, grain.y - cote / 2, cote, cote);
  }
  pinceau.globalAlpha = 1;
}

/** Des traits de lumière qui filent du centre vers les bords. */
function peindreTunnel(pinceau: Pinceau, { largeur, hauteur }: Cadre, temps: number) {
  const portee = Math.hypot(largeur, hauteur) / 2;
  for (let i = 0; i < TRAITS_DU_TUNNEL; i++) {
    const angle = melange(i) * Math.PI * 2;
    const place = (melange(i + 0.5) + temps * (0.5 + (i % 5) * 0.12)) % 1;
    const debut = portee * place ** 2.4;
    const fin = debut + portee * 0.22 * place ** 1.6;
    pinceau.globalAlpha = Math.min(1, place * 1.4) * 0.85;
    pinceau.lineWidth = Math.max(1, hauteur * 0.006 * place);
    pinceau.beginPath();
    pinceau.moveTo(largeur / 2 + Math.cos(angle) * debut, hauteur / 2 + Math.sin(angle) * debut);
    pinceau.lineTo(largeur / 2 + Math.cos(angle) * fin, hauteur / 2 + Math.sin(angle) * fin);
    pinceau.stroke();
  }
  pinceau.globalAlpha = 1;
}

/** De larges rayons qui tournent doucement derrière le Pokémon reçu. */
function peindreRayons(pinceau: Pinceau, { largeur, hauteur }: Cadre, temps: number, force: number) {
  const portee = Math.hypot(largeur, hauteur);
  const [x, y] = [largeur / 2, hauteur * 0.46];
  pinceau.globalAlpha = 0.24 * force;
  for (let i = 0; i < RAYONS; i++) {
    const angle = (i / RAYONS) * Math.PI * 2 + temps * 0.12;
    const demi = (Math.PI / RAYONS) * 0.5;
    pinceau.beginPath();
    pinceau.moveTo(x, y);
    pinceau.lineTo(x + Math.cos(angle - demi) * portee, y + Math.sin(angle - demi) * portee);
    pinceau.lineTo(x + Math.cos(angle + demi) * portee, y + Math.sin(angle + demi) * portee);
    pinceau.fill();
  }
  pinceau.globalAlpha = 1;
}

/** L'anneau de lumière de l'ouverture. */
function peindreOnde(pinceau: Pinceau, { largeur, hauteur }: Cadre, age: number) {
  if (age > 0.9) return;
  pinceau.globalAlpha = 1 - age / 0.9;
  pinceau.lineWidth = hauteur * 0.03 * (1 - age);
  pinceau.beginPath();
  pinceau.arc(largeur / 2, hauteur * SOL, hauteur * 1.1 * age, 0, Math.PI * 2);
  pinceau.stroke();
  pinceau.globalAlpha = 1;
}

const NAISSANCES: Partial<Record<Moment, { par: number; creer: (cadre: Cadre) => Grain }>> = {
  rentre: { par: 260, creer: aspiration },
  envol: { par: 160, creer: trainee },
  chute: { par: 90, creer: trainee },
};

/** Un nombre entre 0 et 1, toujours le même pour un rang donné. */
const melange = (rang: number) => Math.abs(Math.sin(rang * 127.1) * 43758.5453) % 1;

export function lancerEffets(toile: HTMLCanvasElement, pixel: boolean) {
  const pinceau = toile.getContext("2d")!;
  const reduction = pixel ? REDUCTION_PIXEL : 1;
  let moment: Moment = "attente";
  let couleur = "#fff";
  let grains: Grain[] = [];
  let debut = performance.now();
  let avant = debut;
  let image = 0;

  const naitre = (cadre: Cadre, secondes: number) => {
    const { par, creer } = NAISSANCES[moment] ?? { par: 14, creer: poussiere };
    if (moment === "croise") return;
    for (let reste = par * secondes; reste > Math.random(); reste--) grains.push(creer(cadre));
  };

  const dessiner = (maintenant: number) => {
    image = requestAnimationFrame(dessiner);
    const secondes = Math.min(0.05, (maintenant - avant) / 1000);
    avant = maintenant;
    const largeur = Math.round(toile.clientWidth / reduction);
    const hauteur = Math.round(toile.clientHeight / reduction);
    if (toile.width !== largeur) toile.width = largeur;
    if (toile.height !== hauteur) toile.height = hauteur;
    const cadre = { largeur, hauteur, couleur };
    const age = (maintenant - debut) / 1000;
    pinceau.clearRect(0, 0, largeur, hauteur);
    pinceau.fillStyle = pinceau.strokeStyle = couleur;
    if (moment === "croise") peindreTunnel(pinceau, cadre, maintenant / 1000);
    if (moment === "arrive") peindreRayons(pinceau, cadre, maintenant / 1000, Math.min(1, age / 0.8));
    if (moment === "arrive") peindreOnde(pinceau, cadre, age);
    naitre(cadre, secondes);
    peindreGrains(pinceau, grains, secondes, 1);
    grains = grains.filter((grain) => grain.age < grain.vie);
  };
  image = requestAnimationFrame(dessiner);

  return {
    passerA: (suivant: Moment, teinte: string) => {
      [moment, couleur, debut] = [suivant, teinte, performance.now()];
      if (suivant !== "arrive") return;
      const cadre = { largeur: toile.width, hauteur: toile.height, couleur };
      grains.push(...Array.from({ length: 130 }, () => eclat(cadre)));
    },
    arreter: () => cancelAnimationFrame(image),
  };
}
