import { useState } from "react";
import { t } from "../electron/lib/langue.cjs";
import { FenetreCadeaux } from "./Cadeau";
import { Onglets } from "./Dossier";
import { couper, Horloge } from "./Habillage";
import { Icone } from "./icones";
import { agir, type Etat, type Question, type Reglages } from "./pont";

const THEMES: Reglages["theme"][] = ["nuit", "console", "pixel"];

function BoutonRond({
  icone,
  nom,
  bulle,
  enfonce,
  faire,
}: {
  icone: string;
  nom: string;
  bulle?: boolean;
  enfonce?: boolean;
  faire: () => void;
}) {
  return (
    <button
      className="rond"
      aria-label={nom}
      title={bulle ? nom : undefined}
      aria-pressed={enfonce}
      onClick={faire}
    >
      <Icone nom={icone} />
    </button>
  );
}

export function Entete({
  etat,
  console,
  changerConsole,
  demander,
}: {
  etat: Etat;
  /** Absente hors de l'accueil : les onglets n'y servent pas. */
  console?: string;
  changerConsole: (console: string) => void;
  demander: (question: Question) => void;
}) {
  const [cadeaux, setCadeaux] = useState(false);
  const { son, theme } = etat.reglages;
  const themeSuivant = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];
  const quitter = () =>
    demander({
      titre: t("Quitter Cartouche ?"),
      texte: t("Tout est enregistré."),
      oui: t("Quitter"),
      faire: () => agir("fermer"),
    });
  return (
    <header>
      <span className="marque">Cartouche</span>
      {console && <Onglets etat={etat} valeur={console} changer={changerConsole} />}
      <div className="outils">
        <Horloge />
        {etat.cadeau && (
          <BoutonRond icone="cadeau" nom={t("Un cadeau t'attend")} bulle faire={() => setCadeaux(true)} />
        )}
        <BoutonRond
          icone="discord"
          nom={t("Rejoindre le Discord")}
          bulle
          faire={() => agir("ouvrirDiscord")}
        />
        <BoutonRond
          icone={son ? "son" : "muet"}
          nom={son ? t("Couper le son") : t("Remettre le son")}
          enfonce={!son}
          faire={() => agir("regler", "son", !son)}
        />
        <BoutonRond
          icone="theme"
          nom={t("Changer de thème")}
          faire={() => couper(() => agir("regler", "theme", themeSuivant))}
        />
        <BoutonRond icone="quitter" nom={t("Quitter Cartouche")} faire={quitter} />
      </div>
      {cadeaux && <FenetreCadeaux fermer={() => setCadeaux(false)} />}
    </header>
  );
}
