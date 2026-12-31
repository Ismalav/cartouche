// Le Pokémon offert avec une mise à jour, dans « Quoi de neuf ».
import { useEffect, useState } from "react";
import { t } from "../electron/lib/langue.cjs";
import type { Pokemon } from "./banque/modele";
import { Vivant } from "./modele3d/Vivant";
import { Dialogue } from "./Dossier";
import { agir } from "./pont";
import { son } from "./sons";

export type CadeauOffert = { version: string; pris: boolean; histoire: string; pokemon: Pokemon | null };

/** Le cadeau de chaque version, et de quoi le ranger dans la banque. */
export function useCadeaux() {
  const [offerts, setOfferts] = useState<CadeauOffert[]>([]);
  const lire = async () => {
    const recus = await agir("cadeaux");
    if (Array.isArray(recus)) setOfferts(recus);
  };
  useEffect(() => {
    lire();
  }, []);
  const recuperer = async (version: string) => {
    await agir("recupererCadeau", version);
    son("valide");
    await lire();
  };
  return { offerts, reste: offerts.some((c) => !c.pris), recuperer };
}

/** La marque des Pokémon offerts par Cartouche : aucun jeu ne la donne. */
export const Sceau = ({ version }: { version: string }) => (
  <span className="sceau">{t`Cadeau Cartouche ${version}`}</span>
);

export function Cadeau({ cadeau, recuperer }: { cadeau: CadeauOffert; recuperer: () => void }) {
  const { pokemon, pris, histoire } = cadeau;
  if (!pokemon) return null;
  return (
    <div className={`cadeau unique t-${pokemon.types[0].toLowerCase()}`}>
      {pokemon.image.jeu && <Vivant jeu={pokemon.image.jeu} nom={pokemon.image.nom} texte={pokemon.nom} />}
      <div>
        <strong>
          {pokemon.nom}
          {pokemon.shiny && <i className="shiny" title="Shiny" />}
        </strong>
        <Sceau version={cadeau.version} />
        <p>{histoire}</p>
        {pris ? (
          <p role="status">{t("Dans ta banque")}</p>
        ) : (
          <button className="fort" onClick={recuperer}>
            {t("Récupérer")}
          </button>
        )}
      </div>
    </div>
  );
}

/** Ouverte par l'icône du haut : les cadeaux laissés pour plus tard. */
export function FenetreCadeaux({ fermer }: { fermer: () => void }) {
  const { offerts, reste, recuperer } = useCadeaux();
  // Un cadeau qu'on vient de prendre reste affiché jusqu'à la fermeture.
  const [repris, setRepris] = useState<string[]>([]);
  const prendre = (version: string) => {
    setRepris([...repris, version]);
    recuperer(version);
  };
  return (
    <Dialogue fermer={fermer}>
      {(clore) => (
        <>
          <h2>{t("Un cadeau t'attend")}</h2>
          <div className="nouveautes">
            {offerts
              .filter(({ version, pris }) => !pris || repris.includes(version))
              .map((cadeau) => (
                <Cadeau key={cadeau.version} cadeau={cadeau} recuperer={() => prendre(cadeau.version)} />
              ))}
          </div>
          <div className="barre">
            <button data-premier data-retour onClick={clore}>
              {reste ? t("Plus tard") : t("Fermer")}
            </button>
          </div>
        </>
      )}
    </Dialogue>
  );
}
