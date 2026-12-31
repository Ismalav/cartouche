// Les mods d'un jeu 3DS. Ceux qui sont activés vont dans les nouvelles parties.
import { useEffect, useState } from "react";
import { t } from "../electron/lib/langue.cjs";
import { Fenetre } from "./banque/Fenetre";
import { agir, type Jeu } from "./pont";

type Mod = { id: string; nom: string; actif: boolean };
type Action = "mods" | "activerMod" | "supprimerMod" | "ajouterDossierMod" | "ajouterArchiveMod";

export function Mods({ jeu, fermer }: { jeu: Jeu; fermer: () => void }) {
  const [mods, setMods] = useState<Mod[]>([]);
  const faire = async (action: Action, ...details: unknown[]) => {
    const liste = await agir(action, jeu.cle, ...details);
    if (Array.isArray(liste)) setMods(liste);
  };
  useEffect(() => void faire("mods"), []);
  return (
    <Fenetre
      titre="Mods"
      genre="mods"
      fermer={fermer}
      action={
        <>
          <button onClick={() => faire("ajouterDossierMod")}>{t("Ajouter un dossier")}</button>
          <button onClick={() => faire("ajouterArchiveMod")}>{t("Ajouter une archive")}</button>
        </>
      }
    >
      <p>{t("Pour tes prochaines parties. Celles déjà commencées ne changent pas.")}</p>
      <ul className="sauvegardes-t">
        {mods.map(({ id, nom, actif }) => (
          <li key={id}>
            <div>
              <strong>{nom}</strong>
            </div>
            <button role="switch" aria-checked={actif} onClick={() => faire("activerMod", id, !actif)}>
              {actif ? t("Activé") : t("Coupé")}
            </button>
            <button onClick={() => faire("supprimerMod", id)}>{t("Supprimer")}</button>
          </li>
        ))}
      </ul>
    </Fenetre>
  );
}
