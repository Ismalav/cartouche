// Ce qui s'affiche quand l'échange se termine, bien ou mal.
import { t } from "../../electron/lib/langue.cjs";
import { Fenetre } from "../banque/Fenetre";
import { Dessin } from "../banque/Place";
import type { Pokemon } from "../banque/modele";
import { Vivant } from "../modele3d/Vivant";
import type { EtatEchange } from "./echange";
import { echangeEnCours, quitterEchange } from "./reseau";
import { Scene } from "./Scene";

const Arrivee = ({ pokemon }: { pokemon: Pokemon }) => (
  <div className={`arrivee ${pokemon.oeuf ? "" : `t-${pokemon.types[0].toLowerCase()}`}`}>
    {pokemon.image.jeu && !pokemon.oeuf ? (
      <Vivant jeu={pokemon.image.jeu} nom={pokemon.image.nom} texte={pokemon.nom} />
    ) : (
      <Dessin pokemon={pokemon} />
    )}
  </div>
);

export function Fin({ echange, pseudo }: { echange: EtatEchange; pseudo: string }) {
  const { etape, recu, donne } = echange;
  if (etape === "fini" && recu && donne)
    return <Scene donne={donne} recu={recu} pseudo={pseudo} fermer={() => echangeEnCours()?.continuer()} />;
  if (etape === "attente" && recu)
    return (
      <Fenetre titre={t("La liaison a coupé")} genre="fin-e" fermer={quitterEchange}>
        <Arrivee pokemon={recu} />
        <p>{t("L'échange se terminera tout seul quand vous serez connectés tous les deux.")}</p>
      </Fenetre>
    );
  if (etape === "parti")
    return (
      <Fenetre titre={t`${pseudo} a quitté l'échange`} genre="fin-e" fermer={quitterEchange}>
        {null}
      </Fenetre>
    );
  return null;
}
