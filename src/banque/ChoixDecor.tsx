// Le choix du décor, à la place de la fiche : la boîte change à côté pendant qu'on essaie.
import { useState } from "react";
import { t } from "../../electron/lib/langue.cjs";
import { Decor, DESSIN } from "./Decor";
import { Fenetre } from "./Fenetre";
import { NOMBRE_DE_FONDS } from "./fonds";
import type { FondsDunJeu } from "./modele";

/** Les décors de chaque jeu, sans ceux qu'un autre a déjà. */
const sansDoubles = (fonds: FondsDunJeu[]) =>
  fonds
    .map(({ jeu, fonds: siens }) => ({
      jeu,
      choix: siens.flatMap(({ double }, numero) => (double ? [] : `${jeu}/${numero}`)),
    }))
    .filter(({ choix }) => choix.length);

export function ChoixDecor({
  fonds,
  actuel,
  nomDe,
  choisir,
  partout,
  fermer,
}: {
  fonds: FondsDunJeu[];
  actuel: string;
  nomDe: (jeu: string) => string;
  choisir: (fond: string) => void;
  partout: () => void;
  fermer: () => void;
}) {
  const rayons = [
    { jeu: DESSIN, choix: Array.from({ length: NOMBRE_DE_FONDS }, (_, i) => `${DESSIN}/${i}`) },
    ...sansDoubles(fonds),
  ];
  const [ouvert, setOuvert] = useState(
    () => (rayons.find(({ choix }) => choix.includes(actuel)) ?? rayons[0]).jeu,
  );
  const rayon = rayons.find(({ jeu }) => jeu === ouvert)!;
  return (
    <Fenetre
      titre={t("Décor")}
      genre="decor-b"
      fermer={fermer}
      action={<button onClick={partout}>{t("Mettre partout")}</button>}
    >
      <div className="segments" role="radiogroup" aria-label={t("Jeux")}>
        {rayons.map(({ jeu }) => (
          <button key={jeu} role="radio" aria-checked={jeu === ouvert} onClick={() => setOuvert(jeu)}>
            {jeu === DESSIN ? "Cartouche" : nomDe(jeu)}
          </button>
        ))}
      </div>
      <div className="fonds-b">
        {rayon.choix.map((fond, i) => (
          <button
            key={fond}
            aria-label={t`Décor ${i + 1}`}
            aria-current={fond === actuel}
            data-premier={fond === actuel ? "" : undefined}
            onClick={() => choisir(fond)}
          >
            <Decor fond={fond} />
          </button>
        ))}
      </div>
    </Fenetre>
  );
}
