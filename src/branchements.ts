import type { RefObject } from "react";
import { t } from "../electron/lib/langue.cjs";
import { brancherNavigation } from "./navigation";
import { agir, brancherErreurs, type Entree, type Etat, type Message } from "./pont";
import { sonSucces } from "./sons";

/** Relie la page au programme principal, au clavier et aux manettes. À appeler une seule fois. */
export function brancherPage({
  courant,
  setEtat,
  setMessage,
  setEntree,
}: {
  courant: RefObject<{ etat: Etat | null }>;
  setEtat: (etat: Etat) => void;
  setMessage: (message: Message) => void;
  setEntree: (entree: Entree) => void;
}) {
  const { cartouche } = window;
  brancherErreurs(setMessage);
  cartouche.surEtat(setEtat);
  cartouche.surMessage(setMessage);
  cartouche.surSucces(sonSucces);
  agir("etat").then((etat) => etat && setEtat(etat));

  brancherNavigation({
    enJeu: () => !!courant.current.etat?.session?.pret && !document.hasFocus(),
    relais: () => {
      const { session, reglages } = courant.current.etat ?? {};
      if (!session?.relais || session.menu || !reglages || reglages.commandes === "clavier") return null;
      return { touches: reglages.touches, ds: session.console !== "3ds" };
    },
    tenir: (masque) => agir("boutons", masque),
    combinaisons: () => courant.current.etat?.reglages.raccourcis.manette ?? {},
    raccourci: (nom) => agir("raccourci", nom),
    surManette: (nom) => {
      if (nom) setMessage({ genre: "info", texte: t("Manette branchée.") });
    },
    servie: (oui) => agir("manette", oui),
    surEntree: setEntree,
    couperThemes: () => agir("couperThemes"),
    basculerSon: () => {
      const { etat } = courant.current;
      if (etat) agir("regler", "son", !etat.reglages.son);
    },
  });
}
