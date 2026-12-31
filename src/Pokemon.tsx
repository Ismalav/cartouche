// L'image d'un Pokémon, partout dans l'appli : en 3D ou en 2D selon le réglage « Images des Pokémon ».
import { createContext, useContext, useEffect, useState } from "react";
import type { Etat } from "./pont";

export const StyleDesImages = createContext<Etat["reglages"]["images"]>("3d");

/**
 * L'adresse de l'image. Un dessin de la console se reconnaît à sa taille : la classe « dessin »
 * l'agrandit sans flou.
 */
const useAdresse = (jeu: string, nom: string) =>
  `etat://modele/${jeu}/${nom}${useContext(StyleDesImages) === "2d" ? "-2d" : ""}`;
const estDessin = (image: HTMLImageElement) => image.naturalWidth <= 128;

/** Pour une liste : l'image se charge quand elle arrive à l'écran. */
export function PetiteImage({ jeu, nom }: { jeu: string; nom: string }) {
  const adresse = useAdresse(jeu, nom);
  return (
    <img
      key={adresse}
      alt=""
      loading="lazy"
      draggable={false}
      src={adresse}
      onLoad={({ currentTarget }) => currentTarget.classList.toggle("dessin", estDessin(currentTarget))}
    />
  );
}

/** L'ancienne image reste affichée jusqu'à ce que la nouvelle soit prête. */
export function Modele({ jeu, nom, texte }: { jeu: string; nom: string; texte: string }) {
  const src = useAdresse(jeu, nom);
  const [affiche, setVu] = useState<{ src: string; petit: boolean } | null>(null);
  useEffect(() => {
    let monte = true;
    const i = new Image();
    i.onload = () => monte && setVu({ src, petit: estDessin(i) });
    i.onerror = () => monte && setVu(null);
    i.src = src;
    return () => {
      monte = false;
    };
  }, [src]);
  return (
    <span className="modele">
      {affiche && <img src={affiche.src} alt={texte} className={affiche.petit ? "dessin" : undefined} />}
    </span>
  );
}
