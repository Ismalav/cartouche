// Toutes les boîtes d'un coup.
import { t } from "../../electron/lib/langue.cjs";
import { Fenetre } from "./Fenetre";
import { compte, nomBoite, typeDe, type Boite } from "./modele";

/** Une boîte en tout petit : une case de couleur par Pokémon. */
const Mini = ({ boite }: { boite: Boite }) => (
  <span className="mini">
    {boite.places.map((pokemon, place) => (
      <i key={place} className={pokemon ? `${typeDe(pokemon)} pris` : undefined} />
    ))}
  </span>
);

export const ToutesLesBoites = ({
  boites,
  rang,
  choisir,
  fermer,
}: {
  boites: Boite[];
  rang: number;
  choisir: (numero: number) => void;
  fermer: () => void;
}) => (
  <Fenetre titre={t("Boîtes")} genre="toutes-b" fermer={fermer}>
    <div className="minis">
      {boites.map((boite, numero) => (
        <button
          key={numero}
          aria-current={numero === rang}
          data-premier={numero === rang ? "" : undefined}
          onClick={() => choisir(numero)}
        >
          <Mini boite={boite} />
          <strong>{nomBoite(boite, numero)}</strong>
          <small>
            {compte(boite.places)}/{boite.places.length}
          </small>
        </button>
      ))}
    </div>
  </Fenetre>
);
