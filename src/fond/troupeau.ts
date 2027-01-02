// Des Pokémon qui se promènent derrière l'accueil, avec les vrais mouvements de leur jeu.
import { lireBloc } from "../modele3d/bloc";
import { DE_FACE, preparer } from "../modele3d/dessin";

type Modele = Awaited<ReturnType<typeof preparer>>;
type Promeneur = {
  modele: Modele;
  toile: HTMLCanvasElement;
  ombre: HTMLElement;
  /** Hauteur et largeur de la toile, et pixels par seconde en marchant. */
  cote: number;
  large: number;
  allure: number;
  x: number;
  but: number;
  angle: number;
  /** Fin de la pause en cours, en secondes. */
  repos: number;
  geste: number;
};

const ENTRE_DEUX_IMAGES = 1000 / 40;
const MARGE = 0.14;
/** De profil, une queue dépasse : la toile est plus large que haute. */
const LARGEUR = 1.7;
const TAILLE = 0.44;
/** Du milieu du corps au museau, en part de la hauteur de la toile. */
const DEMI_CORPS = 0.36;
/** Les plus grands dépassent les petits sans les écraser. */
const ECART_DE_TAILLE = 0.55;
/** De côté en marchant, mais un peu tourné vers nous. */
const PROFIL = 1.2;
const TOUR_PAR_SECONDE = 2.6;
const REPOS = [2.5, 6];
const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;

const entre = (mini: number, maxi: number) => mini + Math.random() * (maxi - mini);

async function charger(demande: string) {
  const reponse = await fetch(`etat://troupeau/${demande}`);
  if (!reponse.ok) return null;
  const toile = document.createElement("canvas");
  return { toile, modele: await preparer(toile, lireBloc(await reponse.arrayBuffer())) };
}

/** Sans jeu 3DS, il n'y a pas de modèle : son dessin reste posé là. */
function poserImage(sol: HTMLElement, demande: string, rang: number, nombre: number) {
  const image = new Image();
  image.src = `etat://pokemon/${demande}`;
  image.onerror = () => image.remove();
  image.style.left = `${((rang + 0.5) * 100) / nombre}%`;
  sol.append(image);
}

/** Entre quelles places se promener : à droite des tuiles des jeux, s'il reste assez de place. */
function zoneLibre(largeur: number, cote: number) {
  const finDesTuiles = document.querySelector(".tuiles > :last-child")?.getBoundingClientRect().right ?? 0;
  const debut = finDesTuiles < largeur * 0.7 ? finDesTuiles + cote * DEMI_CORPS : 0;
  return [Math.max(0.06 * largeur, debut), 0.94 * largeur];
}

/** Un endroit libre, pour qu'ils ne s'arrêtent pas l'un sur l'autre. */
function choisirBut(moi: Promeneur, tous: Promeneur[], largeur: number) {
  const [debut, fin] = zoneLibre(largeur, moi.cote);
  let meilleur = { place: moi.x, libre: -1 };
  for (let essai = 0; essai < 12; essai++) {
    const place = entre(debut, fin);
    const ecarts = tous.filter((autre) => autre !== moi).map((autre) => Math.abs(autre.but - place));
    const libre = Math.min(largeur / 3, ...ecarts) + Math.min(largeur / 6, Math.abs(place - moi.x));
    if (libre > meilleur.libre) meilleur = { place, libre };
  }
  return meilleur.place;
}

function avancer(moi: Promeneur, tous: Promeneur[], largeur: number, t: number, ecoule: number) {
  const reste = moi.but - moi.x;
  const enMarche = Math.abs(reste) > 2 && moi.allure > 0;
  const voulu = enMarche ? Math.sign(reste) * PROFIL : 0.25;
  const pas = TOUR_PAR_SECONDE * ecoule;
  moi.angle += Math.max(-pas, Math.min(pas, voulu - moi.angle));
  moi.modele.marcher(enMarche, t);
  if (enMarche) {
    // Il n'avance qu'une fois tourné du bon côté.
    const elan = Math.max(0, (Math.sin(moi.angle) * Math.sign(reste)) / Math.sin(PROFIL));
    moi.x += Math.sign(reste) * Math.min(Math.abs(reste), moi.allure * elan * ecoule);
    if (Math.abs(moi.but - moi.x) <= 2) {
      moi.repos = t + entre(REPOS[0], REPOS[1]);
      moi.geste = t + 0.8;
    }
    return;
  }
  if (moi.geste && t > moi.geste) {
    moi.geste = 0;
    moi.repos = Math.max(moi.repos, t + moi.modele.jouer("cri", t) + 0.6);
  }
  // La console affichée a changé, et avec elle la largeur des tuiles.
  const cache = moi.x < zoneLibre(largeur, moi.cote)[0] - 2;
  if (t > moi.repos || cache) moi.but = choisirBut(moi, tous, largeur);
}

function peindre({ modele, toile, ombre, x, cote, large, angle }: Promeneur, t: number) {
  const [l, h] = [large, cote].map((taille) => Math.round(taille * devicePixelRatio));
  if (toile.width !== l) toile.width = l;
  if (toile.height !== h) toile.height = h;
  modele.dessiner(t, DE_FACE + angle, MARGE);
  toile.style.transform = `translateX(${x - large / 2}px)`;
  ombre.style.transform = `translateX(${x - cote / 2}px)`;
}

function mesurer(moi: Promeneur, plusGrand: number, rang: number, nombre: number) {
  const part = (moi.modele.hauteur / plusGrand) ** ECART_DE_TAILLE;
  moi.cote = innerHeight * TAILLE * part;
  moi.large = moi.cote * LARGEUR;
  const pixelsParUnite = (moi.cote * (1 - 2 * MARGE)) / moi.modele.hauteur;
  moi.allure = moi.modele.allure * pixelsParUnite;
  // Chacun sur sa ligne : les derniers sont plus près de nous.
  const profondeur = ((nombre - 1 - rang) * innerHeight * 0.05) / nombre;
  for (const element of [moi.toile, moi.ombre]) {
    element.style.bottom = `${profondeur - (element === moi.toile ? moi.cote * MARGE : moi.cote * 0.03)}px`;
  }
  moi.toile.style.width = `${moi.large}px`;
  moi.toile.style.height = `${moi.cote}px`;
  moi.ombre.style.width = `${moi.cote}px`;
}

export function lancerTroupeau(sol: HTMLElement, demandes: string[]) {
  const tous: Promeneur[] = [];
  let fini = false;
  let minuteur = 0;
  let avant = performance.now() / 1000;

  const ranger = () => {
    const plusGrand = Math.max(...tous.map(({ modele }) => modele.hauteur));
    tous.forEach((moi, rang) => mesurer(moi, plusGrand, rang, tous.length));
  };
  const image = () => {
    minuteur = window.setTimeout(image, ENTRE_DEUX_IMAGES);
    const t = performance.now() / 1000;
    const ecoule = Math.min(0.1, t - avant);
    avant = t;
    if (document.hidden) return;
    for (const moi of tous) {
      if (!calme) avancer(moi, tous, sol.clientWidth, t, ecoule);
      peindre(moi, calme ? 0 : t);
    }
  };
  const accueillir = (modele: Modele, toile: HTMLCanvasElement, rang: number) => {
    const ombre = document.createElement("i");
    const [debut, fin] = zoneLibre(sol.clientWidth, innerHeight * TAILLE);
    const but = debut + ((rang + 0.5) * (fin - debut)) / demandes.length;
    // Ils arrivent par la droite, sans passer derrière les jeux.
    const x = calme || !modele.allure ? but : sol.clientWidth * (1.15 + rang * 0.08);
    tous.push({
      modele,
      toile,
      ombre,
      cote: 0,
      large: 0,
      allure: 0,
      x,
      but,
      angle: 0,
      repos: Infinity,
      geste: 0,
    });
    sol.append(ombre, toile);
    ranger();
  };
  (async () => {
    // L'un après l'autre : chaque modèle occupe un instant la carte graphique.
    for (const [rang, demande] of demandes.entries()) {
      const lu = await charger(demande).catch(() => null);
      if (fini) return lu?.modele.fermer();
      if (lu) accueillir(lu.modele, lu.toile, rang);
      else poserImage(sol, demande, rang, demandes.length);
    }
  })();
  image();
  addEventListener("resize", ranger);
  return () => {
    fini = true;
    clearTimeout(minuteur);
    removeEventListener("resize", ranger);
    tous.forEach(({ modele }) => modele.fermer());
    sol.replaceChildren();
  };
}
