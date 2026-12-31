// Les raccourcis en jeu, dans Options et dans le menu de la partie. Un clic sur une touche la change.
import { useState } from "react";
import {
  ACTIONS,
  completer,
  DEPART,
  enJeu,
  lireAppui,
  morceaux,
  SELECT,
} from "../electron/lib/combinaisons.cjs";
import { t } from "../electron/lib/langue.cjs";
import { nomBouton } from "./navigation";
import { agir, type Etat } from "./pont";
import { Attente } from "./Touches";

type Mode = "clavier" | "manette";

/** Donne une valeur à une action. Si une autre s'en servait, elles échangent. */
function echanger<T>(carte: Record<string, T>, id: string, valeur: T) {
  const autre = Object.keys(carte).find((k) => k !== id && carte[k] === valeur);
  return { ...carte, [id]: valeur, ...(autre ? { [autre]: carte[id] } : {}) };
}

export function Raccourcis({ etat }: { etat: Etat }) {
  const { raccourcis, touches } = etat.reglages;
  const [attente, setAttente] = useState<{ id: string; nom: string; mode: Mode } | null>(null);
  const change = JSON.stringify(raccourcis) !== JSON.stringify(completer(DEPART, touches.clavier));
  const lire = (evenement: KeyboardEvent) => {
    if (["Shift", "Control", "Alt", "Meta", "AltGraph"].includes(evenement.key)) return null;
    const appui = lireAppui(evenement);
    if (!appui) return { souci: t("Cette touche ne peut pas servir de raccourci.") };
    return enJeu(appui, touches.clavier) ? { souci: t("Cette touche sert déjà dans le jeu.") } : { v: appui };
  };
  return (
    <div className="raccourcis">
      <p>{t("Clique sur une touche pour la changer.")}</p>
      <table>
        <thead>
          <tr>
            <th>{t("En jeu")}</th>
            <th>{t("Clavier")}</th>
            <th>{t("Manette")}</th>
          </tr>
        </thead>
        <tbody>
          {ACTIONS.map(([id, nom]) => {
            const k = raccourcis.clavier[id];
            const clavier = k === null ? [] : [morceaux(k).map(t).join(" + ")];
            const b = raccourcis.manette[id];
            const manette = b === null ? [] : [nomBouton(SELECT), nomBouton(b)];
            const cellule = (mode: Mode, touches: string[]) => (
              <button
                className="combinaison"
                aria-label={[t(nom), mode === "clavier" ? t("Clavier") : t("Manette"), ...touches].join(", ")}
                onClick={() => setAttente({ id, nom: t(nom), mode })}
              >
                {touches.length ? touches.map((x) => <kbd key={x}>{x}</kbd>) : "–"}
              </button>
            );
            return (
              <tr key={id}>
                <td>{t(nom)}</td>
                <td>{cellule("clavier", clavier)}</td>
                <td>{cellule("manette", manette)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {change && <button onClick={() => agir("reglerRaccourcis", DEPART)}>{t("Remettre d'origine")}</button>}
      {attente && (
        <Attente<string>
          mode={attente.mode}
          nom={t`le raccourci « ${attente.nom} »`}
          lire={lire}
          refuser={(n) => (n === SELECT ? t("Select sert déjà à lancer les raccourcis.") : null)}
          fermer={() => setAttente(null)}
          choisir={(valeur) => {
            const { id, mode } = attente;
            agir("reglerRaccourcis", {
              ...raccourcis,
              [mode]: echanger<string | number | null>(raccourcis[mode], id, valeur),
            });
            setAttente(null);
          }}
        />
      )}
    </div>
  );
}
