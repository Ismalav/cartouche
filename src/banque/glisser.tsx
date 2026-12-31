// Tirer un Pokémon à la souris. Ce qui peut le recevoir porte « data-cible ».
import { useEffect, useRef, useState, type RefObject } from "react";
import type { Pokemon } from "./modele";
import { Dessin } from "./Place";

/** En dessous, c'est un clic. */
const SEUIL = 7;
/** Tenu sur une flèche, il passe à la boîte d'à côté. */
const ATTENTE_PAGE = 550;
const INCLINAISON_MAX = 14;
/** Où la souris tient l'image, en % de sa hauteur. Au-dessus d'un jeu, elle remonte pour le laisser voir. */
const HAUTEUR_DE_LA_MAIN = 60;
const HAUTEUR_SUR_UN_JEU = 104;

type Point = { x: number; y: number };
type Depart = Point & { pokemon: Pokemon; prendre: () => void };

const cibleEn = ({ x, y }: Point) =>
  document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-cible]") ?? null;

/** Le clic qui suit le relâchement ne doit rien choisir. */
function ignorerLeClic() {
  const avaler = (evenement: Event) => evenement.stopPropagation();
  addEventListener("click", avaler, { capture: true, once: true });
  setTimeout(() => removeEventListener("click", avaler, { capture: true }));
}

/** Va se poser sur la place, ou rentre dans la cartouche. */
function terminer(image: HTMLElement, cible: HTMLElement | null) {
  const cadre = cible?.getBoundingClientRect();
  if (!cadre || matchMedia("(prefers-reduced-motion: reduce)").matches) return Promise.resolve();
  const avale = !cible!.matches(".place");
  const x = cadre.left + cadre.width / 2;
  const y = cadre.top + cadre.height * (avale ? 0.2 : 0.5);
  const arrivee = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${avale ? 0.12 : 1})`;
  return image.animate(
    [
      { transform: image.style.transform, opacity: 1 },
      { transform: arrivee, opacity: avale ? 0.2 : 1 },
    ],
    { duration: avale ? 330 : 180, easing: avale ? "cubic-bezier(.5,0,.8,.4)" : "cubic-bezier(.16,1,.3,1)" },
  ).finished;
}

/** Suit la souris avec un peu de retard, et penche dans le sens du mouvement. */
function useSuivi(
  image: RefObject<HTMLDivElement | null>,
  souris: RefObject<Point>,
  { actif, surUnJeu }: { actif: boolean; surUnJeu: boolean },
) {
  const hauteur = useRef(HAUTEUR_DE_LA_MAIN);
  useEffect(() => {
    hauteur.current = surUnJeu ? HAUTEUR_SUR_UN_JEU : HAUTEUR_DE_LA_MAIN;
  }, [surUnJeu]);
  useEffect(() => {
    if (!actif) return;
    let { x, y } = souris.current;
    let penche = 0;
    let haut = HAUTEUR_DE_LA_MAIN;
    let demande = 0;
    const suivre = () => {
      const ecart = souris.current.x - x;
      x += ecart * 0.35;
      y += (souris.current.y - y) * 0.35;
      const voulu = Math.max(-INCLINAISON_MAX, Math.min(INCLINAISON_MAX, ecart * 0.25));
      penche += (voulu - penche) * 0.2;
      haut += (hauteur.current - haut) * 0.2;
      if (image.current)
        image.current.style.transform = `translate(${x}px, ${y}px) translate(-50%, -${haut}%) rotate(${penche}deg)`;
      demande = requestAnimationFrame(suivre);
    };
    suivre();
    return () => cancelAnimationFrame(demande);
  }, [actif]);
}

export function useGlisser({
  accepte,
  lacher,
  tourner,
}: {
  /** Cette cible peut-elle le recevoir ? */
  accepte: (cible: string) => boolean;
  /** « cible » null : il retourne d'où il vient. */
  lacher: (cible: string | null) => void;
  tourner: (sens: 1 | -1) => void;
}) {
  const [glisse, setGlisse] = useState<Pokemon | null>(null);
  const [cible, setCible] = useState<string | null>(null);
  const image = useRef<HTMLDivElement>(null);
  const souris = useRef<Point>({ x: 0, y: 0 });
  const depart = useRef<Depart | null>(null);
  const tenu = useRef(false);
  const actions = useRef({ accepte, lacher, tourner });
  useEffect(() => {
    actions.current = { accepte, lacher, tourner };
  });
  const [pose, setPose] = useState(false);
  const surUnJeu = !!cible && !cible.startsWith("place:") && accepte(cible);
  useSuivi(image, souris, { actif: !!glisse && !pose, surUnJeu });

  useEffect(() => {
    const bouger = (evenement: PointerEvent) => {
      souris.current = { x: evenement.clientX, y: evenement.clientY };
      const parti = depart.current;
      if (parti && Math.hypot(souris.current.x - parti.x, souris.current.y - parti.y) > SEUIL) {
        depart.current = null;
        tenu.current = true;
        parti.prendre();
        setGlisse(parti.pokemon);
      }
      if (tenu.current) setCible(cibleEn(souris.current)?.dataset.cible ?? null);
    };
    const relever = async (evenement: PointerEvent) => {
      depart.current = null;
      if (!tenu.current) return;
      souris.current = { x: evenement.clientX, y: evenement.clientY };
      tenu.current = false;
      ignorerLeClic();
      const element = evenement.type === "pointerup" ? cibleEn(souris.current) : null;
      const visee = element?.dataset.cible ?? null;
      const bonne = visee && actions.current.accepte(visee) ? visee : null;
      setPose(true);
      if (image.current)
        await terminer(image.current, bonne ? element : document.querySelector(".place.tenue"));
      setPose(false);
      setGlisse(null);
      setCible(null);
      actions.current.lacher(bonne);
    };
    addEventListener("pointermove", bouger);
    addEventListener("pointerup", relever);
    addEventListener("pointercancel", relever);
    return () => {
      removeEventListener("pointermove", bouger);
      removeEventListener("pointerup", relever);
      removeEventListener("pointercancel", relever);
    };
  }, []);

  useEffect(() => {
    if (!glisse || !cible?.startsWith("page:")) return;
    const sens = cible === "page:1" ? 1 : -1;
    const passage = setInterval(() => actions.current.tourner(sens), ATTENTE_PAGE);
    return () => clearInterval(passage);
  }, [glisse, cible]);

  return {
    glisse,
    cible,
    /** À l'appui sur un Pokémon. « prendre » n'est appelé que si la souris bouge vraiment. */
    saisir: (evenement: React.PointerEvent, pokemon: Pokemon, prendre: () => void) => {
      depart.current = { x: evenement.clientX, y: evenement.clientY, pokemon, prendre };
    },
    main: glisse && (
      <div className="main-b" ref={image}>
        <Dessin pokemon={glisse} />
      </div>
    ),
  };
}
