// L'image d'un jeu : trois styles tout prêts, ou chaque réglage à la main.
import { agir, type Graphismes, type Jeu } from "./pont";
import { t } from "../electron/lib/langue.cjs";
import { unSeulEcran } from "../electron/lib/plan.cjs";
import { Choix } from "./Choix";

const STYLES: Record<string, Graphismes> = {
  origine: { nettete: 1, filtre: "aucun", contours: 0 },
  milieu: { nettete: 2, filtre: "aucun", contours: 2 },
  ameliore: { nettete: 4, filtre: "aucun", contours: 4 },
};

type Lissages = [Graphismes["filtre"], string][];
const LISSAGES: Record<string, () => Lissages> = {
  ds: () => [
    ["aucun", t("Aucun")],
    ["bicubique", t("Activé")],
  ],
  gba: () => [
    ["aucun", t("Aucun")],
    ["bicubique", t("Activé")],
    ["xbrz", "xBR"],
    ["mmpx", "MMPX"],
  ],
  "3ds": () => [
    ["aucun", t("Aucun")],
    ["bicubique", t("Bicubique")],
    ["scaleforce", "ScaleForce"],
    ["xbrz", "xBRZ"],
    ["mmpx", "MMPX"],
  ],
};

const dessinDe = (x: Graphismes) => x.dessin ?? "opengl";

export const memeImage = (a: Graphismes, b: Graphismes) =>
  a.nettete === b.nettete &&
  a.filtre === b.filtre &&
  a.contours === b.contours &&
  dessinDe(a) === dessinDe(b);

export function ReglagesImage({ jeu, rendusDs }: { jeu: Jeu; rendusDs: string[] }) {
  const graphismes = jeu.graphismes;
  const regler = (choix: Partial<Graphismes>) => agir("reglerGraphismes", jeu.cle, choix);
  const style = Object.keys(STYLES).find((k) => memeImage(STYLES[k], graphismes)) ?? "";
  const unEcran = unSeulEcran(jeu.console);
  // Le rendu logiciel de melonDS n'a qu'une résolution, celle de la console.
  const logiciel = jeu.console === "ds" && dessinDe(graphismes) === "logiciel";
  return (
    <>
      {jeu.console === "ds" && rendusDs.length > 1 && (
        <Choix
          nom={t("Rendu")}
          aide={t(
            "Le rendu logiciel efface les petits traits noirs au sol, mais garde la résolution de la console.",
          )}
          valeur={dessinDe(graphismes)}
          choix={[
            ["opengl", "OpenGL"],
            ["logiciel", t("Logiciel")],
          ]}
          changer={(v) => regler({ dessin: v })}
        />
      )}
      {!unEcran && !logiciel && (
        <>
          <Choix
            nom={t("Style de l'image")}
            valeur={style}
            choix={[
              ["origine", t("D'origine")],
              ["milieu", t("Entre-deux")],
              ["ameliore", t("Amélioré")],
            ]}
            changer={(v) => regler(STYLES[v])}
          />
          <Choix
            nom={t("Résolution")}
            valeur={graphismes.nettete}
            choix={[1, 2, 3, 4, 6, 8].map((n) => [n, `x${n}`] as [number, string])}
            changer={(v) => regler({ nettete: v })}
          />
        </>
      )}
      <Choix
        nom={t("Lissage")}
        valeur={graphismes.filtre}
        choix={(LISSAGES[unEcran ? "gba" : jeu.console] ?? LISSAGES["3ds"])()}
        changer={(v) => regler({ filtre: v })}
      />
      {jeu.console === "3ds" && (
        <Choix
          nom={t("Contours lisses")}
          valeur={graphismes.contours}
          choix={[
            [0, t("Non")],
            [2, "x2"],
            [4, "x4"],
            [8, "x8"],
          ]}
          changer={(v) => regler({ contours: v })}
        />
      )}
    </>
  );
}
