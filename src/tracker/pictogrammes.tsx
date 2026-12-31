import { IconeType, TYPES } from "../types";
import { t } from "../../electron/lib/langue.cjs";

/** Les icônes d'Ironmon-Tracker, pixel par pixel. */
const DESSINS: Record<string, string[]> = {
  roue: ["00011000", "01111110", "01111110", "11100111", "11100111", "01111110", "01111110", "00011000"],
  PHYSICAL: ["1001001", "0101010", "0011100", "1111111", "0011100", "0101010", "1001001"],
  SPECIAL: ["0011100", "0100010", "1001001", "1010101", "1001001", "0100010", "0011100"],
  coeur: [
    "00110001100",
    "01221012210",
    "12332122221",
    "12322222221",
    "12222222221",
    "01222222210",
    "00122222100",
    "00012221000",
    "00001210000",
    "00000100000",
  ],
};

export function Pixels({ nom, texte }: { nom: string; texte?: string }) {
  const dessin = DESSINS[nom];
  return (
    <svg
      className={"pixels px-" + nom.toLowerCase()}
      viewBox={`0 0 ${dessin[0].length} ${dessin.length}`}
      shapeRendering="crispEdges"
      role={texte ? "img" : undefined}
      aria-label={texte}
      aria-hidden={!texte}
    >
      {dessin.flatMap((l, y) =>
        [...l].map(
          (c, x) => c !== "0" && <path key={x + "," + y} className={"p" + c} d={`M${x} ${y}h1v1h-1z`} />,
        ),
      )}
    </svg>
  );
}

export const Types = ({ types }: { types: string[] }) => (
  <span className="types">
    {types.map((x) => (
      <i key={x} className={"type t-" + x.toLowerCase()}>
        <IconeType nom={x} />
        {t(TYPES[x] ?? x)}
      </i>
    ))}
  </span>
);

/** De un à trois chevrons, vers le haut ou vers le bas. Au-delà de trois crans, ils changent de couleur. */
export function Chevrons({ crans, texte }: { crans: number; texte: string }) {
  if (!crans) return null;
  const nombre = Math.min(3, Math.abs(crans));
  return (
    <svg
      className={`chevrons ${crans > 0 ? "plus" : "moins"}${Math.abs(crans) > 3 ? " intense" : ""}`}
      viewBox="0 0 10 14"
      role="img"
      aria-label={texte}
    >
      {Array.from({ length: nombre }, (_, i) => {
        const y = 7 + (i - (nombre - 1) / 2) * 4;
        return (
          <path
            key={i}
            d={crans > 0 ? `M1 ${y + 2} 5 ${y - 2} 9 ${y + 2}` : `M1 ${y - 2} 5 ${y + 2} 9 ${y - 2}`}
          />
        );
      })}
    </svg>
  );
}

export function Efficacite({ effet }: { effet: number | null }) {
  if (effet === null || effet === 1) return null;
  if (effet === 0) return <b className="moins sans-effet">X</b>;
  return <Chevrons crans={Math.round(Math.log2(effet))} texte={`×${effet}`} />;
}
