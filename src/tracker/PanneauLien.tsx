// Le Soul Link pendant le jeu, au-dessus du petit écran : les liens, ce qui demande une action en premier.
import { useState, type CSSProperties } from "react";
import { Modele } from "../Pokemon";
import { t } from "../../electron/lib/langue.cjs";
import { auPc, type Lie, type Lien, type Paire } from "../pont";
import { Compagnon, Iv, nomAmi, nomMoi } from "./Compagnon";

/** À mettre au PC, à attraper, en vie, puis perdus. */
const rang = (x: Paire) => {
  const tous = [x.moi, ...x.autres];
  return auPc(x) ? 0 : tous.some((y) => y?.mort) ? 3 : tous.every(Boolean) ? 2 : 1;
};

function Cote({
  x,
  jeu,
  jouee,
  survoler,
}: {
  x: Lie | null;
  jeu: string;
  jouee?: boolean;
  survoler: (x: Lie | null) => void;
}) {
  if (!x) return <span className="lie absent">{jouee ? t("Zone déjà jouée") : t("Pas encore attrapé")}</span>;
  return (
    <span
      className={x.mort ? "lie ko" : "lie"}
      onMouseEnter={() => survoler(x)}
      onMouseLeave={() => survoler(null)}
    >
      <Modele jeu={jeu} nom={x.image} texte="" />
      <span className="nom-lie">{x.nom}</span>
    </span>
  );
}

/** « hauteur » : la place, en tailles de texte. Les amis d'abord, puis autant de liens qu'il en tient. */
export function PanneauLien({
  lien,
  jeu,
  theme,
  hauteur,
}: {
  lien: Lien;
  jeu: string;
  theme: string;
  hauteur: number;
}) {
  const n = lien.amis.length;
  const lignes = Math.max(1, Math.floor((hauteur - 4 - (n > 1 ? n * 6.6 : 10)) / (n > 1 ? 5.2 : 4.9)));
  const [survol, setSurvol] = useState<Lie | null>(null);
  const paires = [...lien.paires].sort((a, b) => rang(a) - rang(b));
  // La dernière ligne sert à dire combien de liens ne tiennent pas.
  const vues = paires.length > lignes ? paires.slice(0, Math.max(1, lignes - 1)) : paires;
  const reste = paires.length - vues.length;
  return (
    <div
      className={`tracker panneau-lien th-${theme} ${lien.amis.length > 1 ? "plusieurs" : ""}`}
      style={{ "--camps": 1 + Math.max(1, lien.amis.length) } as CSSProperties}
    >
      <div className="cadre tete-lien">
        <h3>{t("Soul Link")}</h3>
        <span>
          {!lien.enLigne ? t("Connexion au salon…") : lien.amis.length ? "" : t("Ton ami n'est pas là")}
        </span>
      </div>
      {lien.amis.map((a) => (
        <Compagnon key={a.joueur} ami={a} jeu={jeu} serre={lien.amis.length > 1} />
      ))}
      {paires.length > 0 && (
        <div className="camps-lien">
          <span>{nomMoi(lien)}</span>
          {lien.amis.map((a) => (
            <span key={a.joueur}>{nomAmi(a)}</span>
          ))}
        </div>
      )}
      {!paires.length && <p className="cadre">{t("Aucun Pokémon pour l'instant.")}</p>}
      {vues.map((x, i) => (
        <div key={i} className={"cadre lien-t r" + rang(x)}>
          <p>
            <span>{x.zone}</span>
            {rang(x) === 0 && <b>{t("Au PC !")}</b>}
          </p>
          <div>
            <Cote x={x.moi} jeu={jeu} jouee={x.jouee} survoler={setSurvol} />
            {x.autres.map((y, k) => (
              <Cote key={k} x={y} jeu={jeu} survoler={setSurvol} />
            ))}
          </div>
        </div>
      ))}
      {reste > 0 && <p className="cadre">{t`+ ${reste} dans le menu`}</p>}
      {survol && <Iv x={survol} />}
    </div>
  );
}
