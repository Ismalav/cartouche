// Les cartouches de l'étagère : le plastique en dessin, l'étiquette par-dessus.
import type { ReactNode } from "react";

export type Forme = "gba" | "ds" | "n3ds";
export const formeDe = (generation: number): Forme =>
  generation < 4 ? "gba" : generation < 6 ? "ds" : "n3ds";

/** « cadre » : largeur et hauteur du dessin. « creux » : le logement de l'étiquette. */
const MOULES: Record<Forme, { cadre: [number, number]; coque: string; creux: string }> = {
  gba: {
    cadre: [126, 92],
    coque: "M8 0H118Q126 0 126 8V46H123V92H3V46H0V8Q0 0 8 0Z",
    creux: "M14 20H112Q115 20 115 23V68Q115 71 112 71H14Q11 71 11 68V23Q11 20 14 20Z",
  },
  ds: {
    cadre: [88, 96],
    coque: "M6 0H82Q88 0 88 6V74L84 78V96H0V6Q0 0 6 0Z",
    creux: "M8 8H80Q82 8 82 10V63Q82 65 80 65H8Q6 65 6 63V10Q6 8 8 8Z",
  },
  n3ds: {
    cadre: [90, 96],
    coque: "M6 0H78Q82 0 83 4L84 7H87Q90 7 90 10V22Q90 25 87 25H84V96H0V6Q0 0 6 0Z",
    creux: "M8 8H76Q78 8 78 10V63Q78 65 76 65H8Q6 65 6 63V10Q6 8 8 8Z",
  },
};

/** Les dégradés que toutes les cartouches partagent. */
export const Matieres = () => (
  <svg className="matieres" aria-hidden="true">
    <defs>
      <linearGradient id="volume" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#fff" stopOpacity="0.34" />
        <stop offset="0.07" stopColor="#fff" stopOpacity="0.08" />
        <stop offset="0.6" stopColor="#000" stopOpacity="0" />
        <stop offset="0.94" stopColor="#000" stopOpacity="0.16" />
        <stop offset="1" stopColor="#000" stopOpacity="0.42" />
      </linearGradient>
      <linearGradient id="hauteur" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity="0.42" />
        <stop offset="0.05" stopColor="#fff" stopOpacity="0.1" />
        <stop offset="0.5" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.38" />
      </linearGradient>
    </defs>
  </svg>
);

export function Cartouche({ forme, children }: { forme: Forme; children: ReactNode }) {
  const { cadre, coque, creux } = MOULES[forme];
  return (
    <>
      <svg viewBox={`0 0 ${cadre.join(" ")}`} aria-hidden="true">
        <path className="coque" d={coque} />
        {MOULURES[forme]}
        <path fill="url(#volume)" d={coque} />
        <path fill="url(#hauteur)" d={coque} />
        <path className="arete" d={coque} />
        <path className="creux" d={creux} />
      </svg>
      <span className="etiquette-b">{children}</span>
    </>
  );
}

/** Un trait en creux : sombre, avec la lumière accrochée juste en dessous. */
const Grave = ({ d }: { d: string }) => (
  <>
    <path className="lumiere" d={d} transform="translate(0 0.9)" />
    <path className="ombre" d={d} />
  </>
);

const MOULURES: Record<Forme, ReactNode> = {
  gba: (
    <>
      {/* Le plastique est translucide : on devine le circuit. */}
      <path
        className="circuit"
        d="M20 92V76H46V92M52 92V80H74V92M80 92V76H106V92M28 76V72M60 80V72M96 76V72"
      />
      <path className="bandeau" d="M31 4H95Q100.500 4 100.500 9.500T95 15H31Q25.500 15 25.500 9.500T31 4Z" />
      <text x="63" y="12.600">
        CARTOUCHE
      </text>
      <Grave d="M6 7H20M6 10H20M6 13H20M106 7H120M106 10H120M106 13H120M3 46H8M118 46H123" />
    </>
  ),
  ds: (
    <>
      <Grave d="M30 3.200H58M30 5.200H58M3 14V62M85 14V62M84 78H78V96" />
      <path className="bandeau" d="M39 88L44 93L49 88Z" />
    </>
  ),
  n3ds: (
    <>
      <Grave d="M28 3.200H56M28 5.200H56M3 14V62M81 28V62M84 10V22" />
      <path className="bandeau" d="M37 88L42 93L47 88Z" />
    </>
  ),
};

/** Ta banque : une boîte de rangement, avec son couvercle et sa poignée. */
export const Coffre = () => (
  <svg viewBox="0 0 88 78" aria-hidden="true">
    <path className="coque" d="M4 16H84V78H4Z" />
    <path fill="url(#volume)" d="M4 16H84V78H4Z" />
    <path className="sous-couvercle" d="M4 16H84V20H4Z" />
    <path className="couvercle" d="M5 0H83Q88 0 88 5V16H0V5Q0 0 5 0Z" />
    <path fill="url(#hauteur)" d="M5 0H83Q88 0 88 5V16H0V5Q0 0 5 0Z" />
    <path className="bandeau" d="M32 6H56Q58.500 6 58.500 8.500T56 11H32Q29.500 11 29.500 8.500T32 6Z" />
    <Grave d="M10 24V78M78 24V78" />
  </svg>
);
