import { useContext, useEffect, useRef, useState } from "react";
import { Modele, StyleDesImages } from "../Pokemon";
import { lireBloc, type Geste } from "./bloc";
import { preparer } from "./dessin";

/** On ne charge rien pour un Pokémon que le curseur ne fait que survoler. */
const ATTENTE = 180;
const ENTRE_DEUX_IMAGES = 16;
const MARGE = 0.12;
/** Attente avant la suite quand le jeu ne donne pas le geste. */
const SANS_GESTE = 900;
const RADIANS_PAR_PIXEL = 0.011;

async function charger(adresse: string, arret: AbortSignal) {
  await new Promise((suite) => setTimeout(suite, ATTENTE));
  if (arret.aborted) return null;
  const reponse = await fetch(adresse, { signal: arret });
  return reponse.ok ? lireBloc(await reponse.arrayBuffer()) : null;
}

/** Sans modèle 3D, le dessin saute sur place, comme dans les anciens jeux. */
const sauter = (boite: HTMLElement | null) =>
  boite?.animate(
    [
      { transform: "none" },
      { transform: "scale(1.06, 0.92)" },
      { transform: "translateY(-9%) scale(0.97, 1.05)" },
      { transform: "none" },
    ],
    { duration: 260, iterations: 2, easing: "ease-in-out" },
  );

/** Un geste à jouer, et ce qui le suit. Un nouvel objet le fait rejouer. */
export type GesteVoulu = { nom: Geste; ensuite?: () => void };

/**
 * Le Pokémon qui bouge comme dans le jeu, à tourner à la souris. Sans modèle 3D, son image fixe reste.
 * « geste » : à donner, même vide, pour que ses gestes soient chargés.
 */
export function Vivant({
  jeu,
  nom,
  texte,
  geste,
  marge = MARGE,
  quandPret,
}: {
  jeu: string;
  nom: string;
  texte: string;
  geste?: GesteVoulu | null;
  marge?: number;
  quandPret?: () => void;
}) {
  const style = useContext(StyleDesImages);
  const boite = useRef<HTMLDivElement>(null);
  const toile = useRef<HTMLCanvasElement>(null);
  const jouer = useRef<((geste: Geste) => number) | null>(null);
  const tour = useRef(0);
  const [pret, setPret] = useState(false);
  const anime = style !== "2d" && !matchMedia("(prefers-reduced-motion: reduce)").matches;

  const avecGestes = geste !== undefined;
  const deja = useRef(geste);

  useEffect(() => {
    if (!anime) return void quandPret?.();
    const arret = new AbortController();
    let modele: Awaited<ReturnType<typeof preparer>> | null = null;
    let minuteur = 0;
    charger(`etat://anime/${jeu}/${nom}${avecGestes ? "-gestes" : ""}`, arret.signal)
      .then(async (bloc) => {
        const surface = toile.current;
        if (!bloc || !surface || arret.signal.aborted) return;
        const prepare = await preparer(surface, bloc);
        if (arret.signal.aborted) return prepare.fermer();
        modele = prepare;
        const debut = performance.now();
        const secondes = () => (performance.now() - debut) / 1000;
        jouer.current = (voulu) => prepare.jouer(voulu, secondes());
        const image = () => {
          minuteur = window.setTimeout(image, ENTRE_DEUX_IMAGES);
          if (document.hidden) return;
          const largeur = Math.round(surface.clientWidth * devicePixelRatio);
          const hauteur = Math.round(surface.clientHeight * devicePixelRatio);
          if (surface.width !== largeur) surface.width = largeur;
          if (surface.height !== hauteur) surface.height = hauteur;
          prepare.dessiner(secondes(), tour.current, marge);
        };
        image();
        setPret(true);
      })
      .catch((erreur) => {
        if (!arret.signal.aborted) console.warn("Modèle animé :", erreur);
      })
      .finally(() => {
        if (!arret.signal.aborted) quandPret?.();
      });
    return () => {
      arret.abort();
      clearTimeout(minuteur);
      jouer.current = null;
      modele?.fermer();
    };
  }, [jeu, nom, anime, avecGestes]);

  useEffect(() => {
    if (!geste || geste === deja.current) return;
    deja.current = geste;
    const duree = jouer.current?.(geste.nom) ?? 0;
    if (!duree && geste.nom === "cri") sauter(boite.current);
    if (!geste.ensuite) return;
    const suite = setTimeout(geste.ensuite, Math.max(SANS_GESTE, duree * 1000));
    return () => clearTimeout(suite);
  }, [geste]);

  return (
    <div ref={boite} className={pret ? "vivant pret" : "vivant"}>
      <Modele jeu={jeu} nom={nom} texte={texte} />
      {anime && (
        <canvas
          ref={toile}
          aria-hidden
          onPointerDown={(evenement) => evenement.currentTarget.setPointerCapture(evenement.pointerId)}
          onPointerMove={(evenement) => {
            if (evenement.buttons) tour.current += evenement.movementX * RADIANS_PAR_PIXEL;
          }}
        />
      )}
    </div>
  );
}
