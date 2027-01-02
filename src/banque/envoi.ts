import { t } from "../../electron/lib/langue.cjs";
import type { Partie, Pokemon } from "./modele";

/** Pourquoi cette partie ne peut pas les recevoir, ou null. */
export function refusDe(partie: Partie, envoyes: Pokemon[]) {
  if (partie.refus) return partie.refus;
  if (envoyes.every((pokemon) => pokemon.dans?.run === partie.run)) return t("Il y est déjà.");
  if (envoyes.every((pokemon) => pokemon.monde !== partie.monde))
    return t("Un Pokémon d'un jeu modifié ne va que dans ce même jeu, qui ne reçoit que les siens.");
  if (envoyes.every((pokemon) => pokemon.generation > partie.generation))
    return t("Ce jeu est trop ancien pour lui.");
  return null;
}

/** Un passage par la banque ne touche que la sauvegarde faite dans le jeu. */
export const retourAuJeu = (partie: Partie) => [
  partie.reprise && t("« Continuer » repartira de ta dernière sauvegarde faite dans le jeu."),
  partie.instantanees && t("Les sauvegardes instantanées d'avant ne pourront plus être chargées."),
];

/** Ce que le joueur doit savoir avant d'envoyer. */
export function avertissements(partie: Partie, envoyes: Pokemon[]) {
  // Le taux de shiny d'une run peut rendre shiny un Pokémon qui ne l'est pas ailleurs.
  const perdSonEclat = envoyes.some((pokemon) => pokemon.shiny && pokemon.eclat >= partie.seuilShiny);
  const change = envoyes.some((pokemon) => pokemon.generation < partie.generation);
  return [
    change && t("Il ne pourra plus revenir dans un jeu plus ancien."),
    ...retourAuJeu(partie),
    perdSonEclat && t("Il ne sera pas shiny dans ce jeu."),
  ].filter((texte) => typeof texte === "string");
}

/** Ce que le joueur doit savoir avant de sortir un Pokémon de cette partie. */
export const avertissementsDepot = (partie: Partie) =>
  [partie.refus && t("Il ne pourra pas revenir dans cette run."), ...retourAuJeu(partie)].filter(
    (texte) => typeof texte === "string",
  );
