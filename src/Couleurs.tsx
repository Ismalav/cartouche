// Les couleurs du menu, à soi : une couleur principale, un fond et sa luminosité, pour chaque thème.
import { choisies, NEUTRE, NUANCES, palette } from "../electron/lib/couleurs.cjs";
import { t } from "../electron/lib/langue.cjs";
import { Curseur } from "./Curseur";
import { agir, type Etat, type Reglages } from "./pont";

const feuille = document.createElement("style");

/** Pose les couleurs du joueur sur la page. Le thème garde les siennes s'il n'a rien changé. */
export function peindre(theme: Reglages["theme"], couleurs: Reglages["couleurs"]) {
  const variables = Object.entries(palette(theme, couleurs) ?? {}).map(
    ([nom, valeur]) => `--${nom}:${valeur}`,
  );
  feuille.textContent = `:root{${variables.join(";")}}`;
  // Avant les thèmes CSS du joueur, qui ont le dernier mot.
  if (!feuille.isConnected) document.head.append(feuille);
}

function Nuances({
  nom,
  valeur,
  premier,
  changer,
}: {
  nom: string;
  valeur: string;
  premier?: boolean;
  changer: (couleur: string) => void;
}) {
  const choix = [...NUANCES, NEUTRE];
  const aSoi = !choix.includes(valeur);
  return (
    <div className="ligne">
      <div>
        <strong>{nom}</strong>
      </div>
      <div className="nuances" role="radiogroup" aria-label={nom}>
        {choix.map((couleur, rang) => (
          <button
            key={couleur}
            role="radio"
            aria-checked={couleur === valeur}
            aria-label={couleur}
            data-premier={premier && (couleur === valeur || (aSoi && !rang)) ? "" : undefined}
            style={{ "--n": couleur } as React.CSSProperties}
            onClick={() => changer(couleur)}
          />
        ))}
        <label className={aSoi ? "a-soi" : undefined}>
          {t("Autre")}
          <input
            type="color"
            key={valeur}
            defaultValue={valeur}
            onBlur={(evenement) => evenement.target.value !== valeur && changer(evenement.target.value)}
          />
        </label>
      </div>
    </div>
  );
}

export function PageCouleurs({ etat, fermer }: { etat: Etat; fermer: () => void }) {
  const { theme, couleurs } = etat.reglages;
  const choix = choisies(theme, couleurs);
  const changer = (changes: Partial<typeof choix>) => agir("reglerCouleurs", theme, changes);
  return (
    <section className="page">
      <h1>{t("Couleurs")}</h1>
      <Nuances
        premier
        nom={t("Couleur principale")}
        valeur={choix.accent}
        changer={(accent) => changer({ accent })}
      />
      <Nuances nom={t("Fond")} valeur={choix.fond} changer={(fond) => changer({ fond })} />
      <Curseur
        key={theme}
        nom={t("Luminosité")}
        valeur={choix.lumiere}
        changer={(lumiere) => changer({ lumiere })}
      />
      <div className="barre">
        <button data-retour onClick={fermer}>
          {t("Retour")}
        </button>
        <button
          disabled={!couleurs[theme]}
          data-y={t("Remettre d'origine")}
          onClick={() => agir("reglerCouleurs", theme, null)}
        >
          {t("Remettre d'origine")}
        </button>
      </div>
    </section>
  );
}
