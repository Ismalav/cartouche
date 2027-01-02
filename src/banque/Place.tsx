// Une place d'une boîte, et le Pokémon qui y est posé.
import type { CSSProperties } from "react";
import { t } from "../../electron/lib/langue.cjs";
import { PetiteImage } from "../Pokemon";
import { couleurDe } from "./couleurs";
import type { Pokemon } from "./modele";

export type GestesDePlace = {
  /** Le curseur y arrive, au clavier, à la manette ou au clic. */
  choisir: (place: number) => void;
  /** Entrée, ou un clic quand on tient un Pokémon. */
  agir: (place: number) => void;
  survoler?: (place: number | null) => void;
  /** Le bouton de la souris s'enfonce : le Pokémon va peut-être glisser. */
  saisir?: (place: number, evenement: React.PointerEvent) => void;
};

export type EtatDesPlaces = {
  /** Place mise en avant, ou null si elle est ailleurs. */
  choisie: number | null;
  /** Place d'où vient le Pokémon tenu, si elle est dans cette boîte. */
  tenue?: number | null;
  /** Le Pokémon tenu sans la souris : il flotte au-dessus de la place choisie. */
  porte?: Pokemon | null;
  /** Place survolée par le Pokémon qu'on glisse. */
  visee?: number | null;
  nomDuJeu?: (jeu: string) => string;
};

export function Place({
  numero,
  pokemon,
  etat: { choisie, tenue, porte, visee, nomDuJeu },
  gestes: { choisir, agir, survoler, saisir },
}: {
  numero: number;
  pokemon: Pokemon | null;
  etat: EtatDesPlaces;
  gestes: GestesDePlace;
}) {
  const classes = [
    "place",
    pokemon && "prise",
    pokemon?.cadeau && "unique",
    pokemon?.dans && "partie-ailleurs",
    tenue === numero && "tenue",
    visee === numero && "visee",
  ];
  return (
    <button
      className={classes.filter(Boolean).join(" ")}
      aria-label={pokemon ? `${pokemon.nom}, ${t`Niveau ${pokemon.niveau}`}` : t("Place vide")}
      aria-current={choisie === numero}
      data-premier={choisie === numero ? "" : undefined}
      data-cible={`place:${numero}`}
      onFocus={() => choisir(numero)}
      onPointerEnter={() => survoler?.(numero)}
      onPointerLeave={() => survoler?.(null)}
      onPointerDown={(evenement) => {
        if (pokemon && evenement.button === 0) saisir?.(numero, evenement);
      }}
      onClick={(evenement) => {
        // « detail » vaut 0 au clavier et à la manette. À la souris, un clic ne fait que choisir.
        if (evenement.detail === 0 || porte) agir(numero);
      }}
    >
      {pokemon && <Dessin pokemon={pokemon} />}
      {pokemon?.shiny && !pokemon.oeuf && !pokemon.dans && <i className="shiny" />}
      {pokemon?.garde && <i className="garde" title={t("Dans la banque")} />}
      {pokemon?.dans && (
        <span className="ailleurs" style={{ "--jeu": couleurDe(pokemon.dans.jeu) } as CSSProperties}>
          {t`Dans ${nomDuJeu?.(pokemon.dans.jeu) ?? ""}`}
        </span>
      )}
      {porte && choisie === numero && <Porte pokemon={porte} />}
    </button>
  );
}

/** Le Pokémon tenu au clavier ou à la manette. */
export const Porte = ({ pokemon }: { pokemon: Pokemon }) => (
  <span className="porte">
    <Dessin pokemon={pokemon} />
  </span>
);

export function Dessin({ pokemon }: { pokemon: Pick<Pokemon, "oeuf" | "nom" | "image"> }) {
  if (pokemon.oeuf) return <Oeuf />;
  if (!pokemon.image.jeu) return <span>{pokemon.nom}</span>;
  const { jeu, nom } = pokemon.image;
  return <PetiteImage jeu={jeu} nom={nom} />;
}

export const Oeuf = () => (
  <svg className="oeuf" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 3c3.600 0 6.500 5.600 6.500 10.500a6.500 6.500 0 0 1-13 0C5.500 8.600 8.400 3 12 3z" />
  </svg>
);
