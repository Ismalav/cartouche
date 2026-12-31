// Les jeux rangés en cartouches, en bas de la page. Poser un Pokémon sur l'un d'eux l'y envoie.
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { pluriel, type Jeu } from "../pont";
import { t } from "../../electron/lib/langue.cjs";
import { Icone } from "../icones";
import { adresseHeros, adresseLogo, court } from "../Vignette";
import { Cartouche, Coffre, formeDe, Matieres } from "./Cartouche";
import { couleurDe } from "./couleurs";
import type { Pokemon } from "./modele";
import type { PartiesDunJeu } from "./parJeu";
import { Porte } from "./Place";

export function Etagere({
  rayons,
  jeux,
  ouvert,
  visee,
  recu,
  porte,
  tenu,
  refuse,
  choisir,
  surveiller,
  children,
}: {
  rayons: PartiesDunJeu[];
  jeux: Jeu[];
  /** Le jeu affiché, ou null pour la banque. */
  ouvert: string | null;
  /** Là où irait le Pokémon tenu : « banque », « jeu:… », ou null. */
  visee: string | null;
  /** Le jeu qui vient de recevoir un Pokémon. */
  recu?: string;
  /** Le Pokémon tenu sans la souris. */
  porte: Pokemon | null;
  /** Un Pokémon est tenu, à la souris ou non. */
  tenu: boolean;
  refuse: (cible: string) => boolean;
  /** Même écriture que « visee ». */
  choisir: (cible: string) => void;
  surveiller: (cible: string | null) => void;
  /** Ce qui est écrit sur la planche. */
  children: ReactNode;
}) {
  const rangee = useMolette<HTMLDivElement>();
  const cartouche = (cible: string, forme: string, estOuvert: boolean, recoit = false) => ({
    className: ["cartouche-b", forme]
      .concat(estOuvert ? "ouverte" : [])
      .concat(visee === cible ? "visee" : [])
      .concat(recoit ? "recoit" : [])
      .concat(tenu && refuse(cible) ? "refuse" : [])
      .join(" "),
    "data-cible": cible,
    onClick: () => choisir(cible),
    onFocus: () => surveiller(cible),
    onBlur: () => surveiller(null),
    onPointerEnter: () => surveiller(cible),
    onPointerLeave: () => surveiller(null),
  });
  return (
    <div className={tenu ? "etagere tend" : "etagere"}>
      <Matieres />
      <div className="cartouches-b" ref={rangee}>
        <button {...cartouche("banque", "ta-banque", ouvert === null)}>
          <Coffre />
          <Icone nom="banque" />
          <b>{t("Ta banque")}</b>
          {porte && visee === "banque" && <Porte pokemon={porte} />}
        </button>
        {rayons.map(({ jeu: cle, parties }) => {
          const jeu = jeux.find((j) => j.cle === cle);
          const forme = formeDe(parties[0].generation);
          return (
            <button
              key={cle}
              {...cartouche(`jeu:${cle}`, forme, ouvert === cle, recu === cle)}
              style={{ "--jeu": couleurDe(cle) } as CSSProperties}
              aria-label={jeu && court(jeu)}
            >
              <Cartouche forme={forme}>
                {jeu?.logo ? (
                  <img src={adresseLogo(jeu)} alt="" draggable={false} />
                ) : (
                  <b>{jeu && court(jeu)}</b>
                )}
                <img className="heros-b" src={adresseHeros(cle)} alt="" draggable={false} />
              </Cartouche>
              {parties.length > 1 && <small>{pluriel(parties.length, "partie")}</small>}
              {porte && visee === `jeu:${cle}` && <Porte pokemon={porte} />}
            </button>
          );
        })}
      </div>
      <div className="planche-b">{children}</div>
    </div>
  );
}

/** La molette fait défiler la rangée de côté. */
export function useMolette<E extends HTMLElement>() {
  const rangee = useRef<E>(null);
  useEffect(() => {
    const element = rangee.current;
    const defiler = (evenement: WheelEvent) => {
      if (element) element.scrollLeft += evenement.deltaY;
    };
    element?.addEventListener("wheel", defiler, { passive: true });
    return () => element?.removeEventListener("wheel", defiler);
  }, []);
  return rangee;
}
