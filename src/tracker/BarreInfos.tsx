import { useEffect, useState, type ReactNode } from "react";
import { type Fiche, type Reglages } from "../pont";
import { type Ennemi } from "./commun";
import { t } from "../../electron/lib/langue.cjs";
import { IconeType, TYPES } from "../types";
import { Modele } from "../Pokemon";

/**
 * Le lieu, les badges, la note sur l'adversaire et la dernière attaque reçue, chacun son tour. Un clic
 * passe au suivant.
 */
export function Barre({
  fiche,
  moi,
  reglages,
  ecrire,
  situer,
}: {
  fiche: Fiche;
  moi: boolean;
  reglages: Reglages;
  ecrire: (e: Ennemi) => void;
  situer: () => void;
}) {
  const [tour, setTour] = useState(0);
  const ennemi = moi ? null : fiche.ennemi;
  const lignes: ReactNode[] = [];
  const suivant = () => setTour((n) => n + 1);
  if (fiche.coup && fiche.ennemi && reglages.trackerCoup)
    lignes.push(
      <button
        key="coup"
        onClick={suivant}
        className={fiche.coup.degats >= fiche.moi.pv ? "moins" : undefined}
      >
        {t`${fiche.coup.nom} : ${fiche.coup.degats} dégâts`}
      </button>,
    );
  if (ennemi && reglages.trackerNote)
    lignes.push(
      <button key="note" onClick={() => ecrire(ennemi)} className={ennemi.note ? undefined : "vide"}>
        {ennemi.note || t("Laisser une note")}
      </button>,
    );
  if (fiche.lieu && moi && reglages.trackerLieu)
    lignes.push(
      <button key="lieu" onClick={situer} className="lieu">
        <span>{fiche.lieu.nom}</span>
        {!!fiche.lieu.vus.length && <span className="moyen">{t`Vus : ${fiche.lieu.vus.length}`}</span>}
      </button>,
    );
  if (fiche.badges && reglages.trackerBadges)
    lignes.push(
      <button key="badges" onClick={suivant} className="badges">
        {fiche.badges.map((badge, i) => (
          <span
            key={i}
            className={badge.pris ? undefined : "manque"}
            title={badge.nom ?? undefined}
            role="img"
            aria-label={`${badge.nom ?? t(TYPES[badge.type])} : ${badge.pris ? t("gagné") : t("pas encore")}`}
          >
            <IconeType nom={badge.type} />
          </span>
        ))}
      </button>,
    );
  const nombre = lignes.length;
  useEffect(() => {
    if (nombre < 2) return;
    const m = setInterval(suivant, 6000);
    return () => clearInterval(m);
  }, [nombre, tour]);
  // Une attaque reçue passe devant tout de suite.
  useEffect(() => setTour(0), [fiche.coup?.nom, fiche.coup?.degats]);
  return nombre ? <div className="cadre barre-t">{lignes[tour % nombre]}</div> : null;
}

export const MonEquipe = ({ fiche }: { fiche: Fiche }) => (
  <div className="cadre equipe-t">
    {fiche.equipe.map((x, i) => (
      <span key={i} className={x.pv ? (x.actif ? "actif" : undefined) : "ko"} title={x.nom}>
        <Modele jeu={fiche.jeu} nom={x.image} texte={x.nom} />
        {x.niveau}
      </span>
    ))}
  </div>
);
