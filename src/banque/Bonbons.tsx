// Se donner des Super Bonbons dans la sauvegarde d'une partie.
import { useState } from "react";
import { t } from "../../electron/lib/langue.cjs";
import { retourAuJeu } from "./envoi";
import { Fenetre } from "./Fenetre";
import type { Partie } from "./modele";

const NOMBRES = [10, 50, 99];

export function Bonbons({
  partie,
  donner,
  fermer,
}: {
  partie: Partie;
  donner: (nombre: number) => void;
  fermer: () => void;
}) {
  const [nombre, setNombre] = useState(NOMBRES[0]);
  return (
    <Fenetre
      titre={t("Super Bonbons")}
      genre="bonbons-b"
      fermer={fermer}
      action={
        <button className="fort" onClick={() => donner(nombre)}>
          {t("Ajouter")}
        </button>
      }
    >
      <div className="segments" role="radiogroup" aria-label={t("Super Bonbons")}>
        {NOMBRES.map((choix) => (
          <button key={choix} role="radio" aria-checked={choix === nombre} onClick={() => setNombre(choix)}>
            {choix}
          </button>
        ))}
      </div>
      <p>{t("Ils vont dans ton sac. Ta sauvegarde est copiée avant.")}</p>
      {retourAuJeu(partie).map((texte) => texte && <p key={texte}>{texte}</p>)}
    </Fenetre>
  );
}
