import { Icone } from "../icones";

/** Un bouton avec son dessin. « y » et « start » : ce que dit la barre des touches. */
export const Outil = ({
  icone,
  nom,
  faire,
  bloque,
  y,
  start,
}: {
  icone: string;
  nom: string;
  faire: () => void;
  bloque?: boolean;
  y?: boolean;
  start?: boolean;
}) => (
  <button
    className="outil-b"
    disabled={bloque}
    data-y={y ? nom : undefined}
    data-start={start ? nom : undefined}
    onClick={faire}
  >
    <Icone nom={icone} />
    <span>{nom}</span>
  </button>
);
