// Les objets qui ouvrent un événement du jeu : le joueur va ensuite chercher le Pokémon lui-même.
import { t } from "../../electron/lib/langue.cjs";
import { retourAuJeu } from "./envoi";
import { Fenetre } from "./Fenetre";
import { Dessin } from "./Place";
import type { Partie } from "./modele";

export function ObjetsEvenement({
  partie,
  donner,
  fermer,
}: {
  partie: Partie;
  donner: (numero: number) => void;
  fermer: () => void;
}) {
  return (
    <Fenetre titre={t("Objets d'événement")} genre="objets-b" fermer={fermer}>
      <p>
        {partie.objets.length
          ? t("Choisis un objet : il va dans ton sac. Tu attrapes ensuite le Pokémon dans le jeu.")
          : t(
              "Ce jeu n'a pas d'objet d'événement. Ses Pokémon distribués sont dans la banque, à Événements.",
            )}
      </p>
      <ul className="choisis trouves">
        {partie.objets.map(({ numero, nom, possede, lieu, pokemon }) => (
          <li key={numero}>
            <button disabled={possede} onClick={() => donner(numero)}>
              <Dessin pokemon={{ ...pokemon[0], oeuf: false }} />
              <strong>{nom}</strong>
              <span>
                {pokemon.map((x) => x.nom).join(", ")}
                <small>{possede ? t("Tu l'as déjà.") : lieu}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {!!partie.objets.length && retourAuJeu(partie).map((texte) => texte && <p key={texte}>{texte}</p>)}
    </Fenetre>
  );
}
