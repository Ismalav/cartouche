// Reprendre une partie commencée avec un autre émulateur : celles trouvées sur ce PC, ou un fichier au choix.
import { useEffect, useState } from "react";
import { t } from "../electron/lib/langue.cjs";
import { Fenetre } from "./banque/Fenetre";
import { agir, duree, quand, type Etat } from "./pont";
import { court } from "./Vignette";

type Trouvee = {
  chemin: string;
  date: number;
  jeux: string[];
  manque: string | null;
  dresseur: string;
  secondes: number;
  pokemon: number;
};
type Arrivee = { run: string; jeu: string };

/** Les mêmes que dans electron/lib/autres-emulateurs.cjs. */
export const estSauvegarde = (nom: string) => /(\.(sav|srm|dsv|sa1)|^main)$/i.test(nom);

export function ImporterSauvegarde({
  etat,
  fichier,
  fermer,
  arrivee,
}: {
  etat: Etat;
  fichier?: string;
  fermer: () => void;
  arrivee: (partie: Arrivee) => void;
}) {
  const [trouvees, setTrouvees] = useState<Trouvee[] | null>(null);
  const recevoir = (sauvegarde: Trouvee | true | undefined) =>
    typeof sauvegarde === "object" && setTrouvees([sauvegarde]);
  useEffect(() => {
    if (fichier) agir("regarderSauvegarde", fichier).then((vue) => (vue ? recevoir(vue) : fermer()));
    else agir("chercherSauvegardes").then((liste) => setTrouvees(Array.isArray(liste) ? liste : []));
  }, []);
  const importer = async (chemin: string, cle: string) => {
    const partie = await agir("importerSauvegarde", chemin, cle);
    if (typeof partie === "object") arrivee(partie);
  };
  const nomDe = (cle: string) => {
    const jeu = etat.jeux.find((j) => j.cle === cle);
    return jeu ? court(jeu) : cle;
  };
  return (
    <Fenetre
      titre={t("Importer une sauvegarde")}
      genre="importer-s"
      fermer={fermer}
      action={
        <button onClick={async () => recevoir(await agir("choisirSauvegarde"))}>
          {t("Choisir un fichier")}
        </button>
      }
    >
      <p>
        {t(
          "Pour une partie du jeu d'origine, sauvegardée dans le jeu. Les sauvegardes rapides de l'émulateur ne se reprennent pas.",
        )}
      </p>
      {!trouvees && <p>{t("Recherche en cours")}</p>}
      {trouvees && !trouvees.length && <p>{t("Aucune sauvegarde trouvée sur ce PC.")}</p>}
      <ul className="sauvegardes-t">
        {trouvees?.map((sauvegarde) => (
          <li key={sauvegarde.chemin}>
            <div>
              <strong>{t`${sauvegarde.dresseur}, ${sauvegarde.pokemon} Pokémon`}</strong>
              <span>
                {quand(sauvegarde.date)}, {t`${duree(sauvegarde.secondes * 1000)} de jeu`}
              </span>
              <span className="chemin">{sauvegarde.chemin}</span>
            </div>
            {sauvegarde.manque ? (
              <span>{t`Ajoute d'abord ${sauvegarde.manque}.`}</span>
            ) : (
              sauvegarde.jeux.map((cle) => (
                <button key={cle} className="fort" onClick={() => importer(sauvegarde.chemin, cle)}>
                  {nomDe(cle)}
                </button>
              ))
            )}
          </li>
        ))}
      </ul>
    </Fenetre>
  );
}
