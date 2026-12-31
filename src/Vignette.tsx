// L'image d'un jeu : tuile de l'accueil et étiquette de la cartouche.
import { useEffect, useState } from "react";
import { type Jeu } from "./pont";
import { vignette } from "./scene";

export const fondDe = (j?: Affiche) => (j?.fond ? { jeu: j.cle, ...j.fond } : null);

export const court = (j: Affiche) => (j.famille === "xy" ? j.nom : j.nom.replace("Pokémon ", ""));

type Affiche = Pick<Jeu, "cle" | "nom"> & Partial<Jeu>;

/** Le Pokémon de sa jaquette. */
export const adresseHeros = (cle: string) => `etat://visuel/${cle}/heros`;

export const adresseLogo = (j: { cle: string; logo?: string | null }) =>
  `etat://visuel/${j.cle}/logo?${j.logo}`;

export function Vignette({ jeu, theme, decor = jeu.cle }: { jeu: Affiche; theme: string; decor?: string }) {
  const [src, setSrc] = useState("");
  const fond = fondDe(jeu);
  const illustre = !!fond && fond.genre !== "partie";
  useEffect(() => {
    let ici = true;
    vignette(decor, theme, fond).then((s) => {
      if (ici) setSrc(s);
    });
    return () => {
      ici = false;
    };
  }, [decor, theme, fond?.genre, fond?.version]);
  // Un logo ne se pose jamais sur une image : soit l'image et le nom écrit, soit le logo seul.
  if (!illustre && jeu.logo) return <img alt="" className="logo" src={adresseLogo(jeu)} />;
  return (
    <>
      {src && <img alt="" src={src} />}
      <b>{court(jeu)}</b>
    </>
  );
}
