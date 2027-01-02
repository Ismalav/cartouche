// Une nouvelle partie d'un jeu libre : un ROM hack ou un fangame, lancé tel quel.
import { useState } from "react";
import { t } from "../electron/lib/langue.cjs";
import { Mods } from "./Mods";
import { type Jeu } from "./pont";

export function JeuLibre({
  jeu,
  lancer,
  fermer,
}: {
  jeu: Jeu;
  lancer: (nom: string) => void;
  fermer: () => void;
}) {
  const [nom, setNom] = useState("");
  const [mods, setMods] = useState(false);
  return (
    <section className="page">
      <h1>{t("Nouvelle partie")}</h1>
      <h2>{jeu.nom}</h2>
      <p>{t("Les ROM hacks sont en bêta.")}</p>
      <p>
        {t(
          "Cartouche ne connaît pas le contenu de ce jeu : il se joue tel quel, sans randomizer, fiche, banque ni succès.",
        )}
      </p>
      <p>{t("Sauvegardes instantanées, vitesse, captures et réglages d'image marchent comme d'habitude.")}</p>
      <div className="barre fixe">
        <input
          type="text"
          className="champ"
          aria-label={t("Nom de la partie")}
          placeholder={t("Nom de la partie")}
          value={nom}
          maxLength={40}
          spellCheck={false}
          onChange={(evenement) => setNom(evenement.target.value)}
        />
        <button data-premier className="fort" data-start={t("Jouer")} onClick={() => lancer(nom)}>
          {t("Commencer")}
        </button>
        {jeu.console === "3ds" && <button onClick={() => setMods(true)}>Mods</button>}
        <button data-retour onClick={fermer}>
          {t("Retour")}
        </button>
      </div>
      {mods && <Mods jeu={jeu} fermer={() => setMods(false)} />}
    </section>
  );
}
