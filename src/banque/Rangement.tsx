// La boîte ouverte : sa barre de titre, son décor et ses places. On passe à la voisine en glissant.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { t } from "../../electron/lib/langue.cjs";
import { Nom } from "../Nom";
import { premier } from "../navigation";
import { Decor } from "./Decor";
import { couleurDuFond } from "./fonds";
import { compte, fondDe, nomBoite, type Boite } from "./modele";
import { Place, type EtatDesPlaces, type GestesDePlace } from "./Place";

const PAR_RANGEE = 6;
const RIEN: GestesDePlace = { choisir: () => {}, agir: () => {} };

const cadreDe = (boite: Boite, rang: number) =>
  boite.cadre ?? couleurDuFond(Number(fondDe(boite, rang).split("/")[1]));

type Sens = 1 | -1;
type Page = { cle: string; boite: Boite; rang: number };

export function Rangement({
  lieu,
  boites,
  rang,
  couleur,
  changer,
  nommer,
  etat,
  gestes,
}: {
  /** La banque ou une partie : change quand on passe de l'une à l'autre. */
  lieu: string;
  boites: Boite[];
  rang: number;
  /** Celle du jeu ouvert ; sans elle, chaque boîte a la sienne. */
  couleur?: string;
  changer: (numero: number) => void;
  /** Sans lui, le nom ne se change pas. */
  nommer?: (nom: string) => void;
  etat: EtatDesPlaces;
  gestes: GestesDePlace;
}) {
  const boite = boites[rang];
  const page = { cle: `${lieu} ${rang}`, boite, rang };
  const sortante = usePageSortante(page, boites.length);
  const tourner = (sens: Sens) => changer((rang + sens + boites.length) % boites.length);
  const cadre = useBord((sens) => {
    if (etat.choisie === null || boite.equipe) return;
    gestes.choisir(etat.choisie - sens * (PAR_RANGEE - 1));
    tourner(sens);
  });
  return (
    <div
      className="rangement"
      ref={cadre}
      style={{ "--coque-b": couleur ?? cadreDe(boite, rang) } as CSSProperties}
    >
      <div className="titre-b">
        <Fleche sens={-1} nom={t("Boîte précédente")} tourner={tourner} />
        <div>
          {nommer ? (
            <Nom
              de={String(rang)}
              nom={boite.nom}
              vide={t`Boîte ${rang + 1}`}
              titre={t("Nom de la boîte")}
              petit
              garder={nommer}
            />
          ) : (
            <strong>{nomBoite(boite, rang)}</strong>
          )}
          <Languettes boites={boites} rang={rang} changer={changer} />
        </div>
        <Fleche sens={1} nom={t("Boîte suivante")} tourner={tourner} />
      </div>
      <div className="piste-b">
        {sortante && (
          <div
            key={sortante.cle}
            inert
            className={sortante.sens > 0 ? "page-b sort-gauche" : "page-b sort-droite"}
          >
            <Contenu page={sortante} etat={{ choisie: null, nomDuJeu: etat.nomDuJeu }} gestes={RIEN} />
          </div>
        )}
        <div
          key={`${page.cle} `}
          className={!sortante ? "page-b" : sortante.sens > 0 ? "page-b vient-droite" : "page-b vient-gauche"}
        >
          <Contenu page={page} etat={etat} gestes={gestes} />
        </div>
      </div>
    </div>
  );
}

const DUREE = 420;

/** La boîte qu'on vient de quitter, le temps qu'elle sorte de l'écran. */
function usePageSortante(page: Page, nombre: number) {
  const affichee = useRef(page);
  const [sortante, setSortante] = useState<(Page & { sens: Sens }) | null>(null);
  useLayoutEffect(() => {
    const avant = affichee.current;
    affichee.current = page;
    if (avant.cle === page.cle) return;
    const pas = page.rang - avant.rang;
    // De la dernière à la première, on continue dans le même sens.
    const tour = nombre > 2 && Math.abs(pas) === nombre - 1;
    setSortante({ ...avant, sens: pas < 0 !== tour ? -1 : 1 });
    if (document.activeElement === document.body && !document.querySelector("dialog[open]")) premier();
  });
  useEffect(() => {
    if (!sortante) return;
    const fin = setTimeout(() => setSortante(null), DUREE);
    return () => clearTimeout(fin);
  }, [sortante]);
  return sortante;
}

/** Les flèches du clavier ou de la manette n'ont plus rien devant elles : on change de boîte. */
function useBord(sortir: (sens: Sens) => void) {
  const cadre = useRef<HTMLDivElement>(null);
  const derniere = useRef(sortir);
  useEffect(() => {
    derniere.current = sortir;
  });
  useEffect(() => {
    const element = cadre.current;
    const ecouter = (evenement: Event) => {
      const { detail } = evenement as CustomEvent<string>;
      const surUnePlace = (evenement.target as HTMLElement).matches(".place");
      if (surUnePlace && (detail === "gauche" || detail === "droite"))
        derniere.current(detail === "droite" ? 1 : -1);
    };
    element?.addEventListener("bord", ecouter);
    return () => element?.removeEventListener("bord", ecouter);
  }, []);
  return cadre;
}

const Contenu = ({
  page: { boite, rang },
  etat,
  gestes,
}: {
  page: Page;
  etat: EtatDesPlaces;
  gestes: GestesDePlace;
}) => (
  <>
    <Decor fond={fondDe(boite, rang)} />
    <div className="places">
      {boite.places.map((pokemon, i) => (
        <Place key={i} numero={i} pokemon={pokemon} etat={etat} gestes={gestes} />
      ))}
    </div>
  </>
);

const Languettes = ({
  boites,
  rang,
  changer,
}: {
  boites: Boite[];
  rang: number;
  changer: (numero: number) => void;
}) => (
  <div className="languettes-b" data-hors-parcours data-pages={t("Boîte")}>
    <span>{t`${compte(boites[rang].places)} sur ${boites[rang].places.length}`}</span>
    {boites.map((boite, i) => (
      <button
        key={i}
        aria-label={nomBoite(boite, i)}
        title={nomBoite(boite, i)}
        aria-current={i === rang}
        className={compte(boite.places) ? "pleine" : undefined}
        onClick={() => changer(i)}
      />
    ))}
  </div>
);

const Fleche = ({ sens, nom, tourner }: { sens: Sens; nom: string; tourner: (sens: Sens) => void }) => (
  <button
    className="fleche-b"
    data-hors-parcours
    data-cible={`page:${sens}`}
    aria-label={nom}
    title={nom}
    onClick={() => tourner(sens)}
  >
    <svg viewBox="0 0 24 24" className="icone" aria-hidden="true">
      <path d={sens < 0 ? "M15 4l-8 8 8 8" : "M9 4l8 8-8 8"} />
    </svg>
  </button>
);
