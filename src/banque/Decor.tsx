// Le décor d'une boîte : un dessin de Cartouche, ou un fond tiré d'un jeu du joueur.
import { useLayoutEffect, useRef } from "react";
import { HAUTEUR, LARGEUR, peindreFond } from "./fonds";

export const DESSIN = "dessin";

export function Decor({ fond }: { fond: string }) {
  const [jeu, numero] = fond.split("/");
  if (jeu === DESSIN) return <Dessine numero={Number(numero)} />;
  return <img className="fond-b" src={`etat://boite/${fond}`} alt="" draggable={false} loading="lazy" />;
}

function Dessine({ numero }: { numero: number }) {
  const toile = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    if (toile.current) peindreFond(toile.current, numero);
  }, [numero]);
  return <canvas className="fond-b" ref={toile} width={LARGEUR} height={HAUTEUR} aria-hidden="true" />;
}
