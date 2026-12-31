// Toutes les parties d'un jeu sur une ligne. Celle qui est ouverte se renomme sur place.
import type { CSSProperties } from "react";
import { t } from "../../electron/lib/langue.cjs";
import { Nom } from "../Nom";
import { couleurDe } from "./couleurs";
import { useMolette } from "./Etagere";
import type { Partie } from "./modele";
import type { PartiesDunJeu } from "./parJeu";

export function LigneParties({
  rayon: { jeu, parties },
  ouverte,
  visee,
  refuse,
  choisir,
  surveiller,
  renommer,
}: {
  rayon: PartiesDunJeu;
  ouverte: string | null;
  /** La partie qui recevrait le Pokémon tenu. */
  visee: string | null;
  refuse: (partie: Partie) => boolean;
  choisir: (cible: string) => void;
  surveiller: (cible: string | null) => void;
  renommer: (run: string, nom: string) => void;
}) {
  return (
    <div
      className="parties-b"
      ref={useMolette<HTMLDivElement>()}
      style={{ "--jeu": couleurDe(jeu) } as CSSProperties}
    >
      {parties.map((partie) =>
        partie.run === ouverte ? (
          <Nom
            key={partie.run}
            de={partie.run}
            nom={partie.nom}
            titre={t("Renommer la partie")}
            petit
            garder={(nom) => renommer(partie.run, nom)}
          />
        ) : (
          <button
            key={partie.run}
            data-cible={`partie:${partie.run}`}
            title={partie.dresseur}
            className={[visee === partie.run && "visee", refuse(partie) && "refuse"]
              .filter(Boolean)
              .join(" ")}
            onClick={() => choisir(`partie:${partie.run}`)}
            onFocus={() => surveiller(`partie:${partie.run}`)}
            onBlur={() => surveiller(null)}
            onPointerEnter={() => surveiller(`partie:${partie.run}`)}
            onPointerLeave={() => surveiller(null)}
          >
            {partie.nom}
          </button>
        ),
      )}
    </div>
  );
}
