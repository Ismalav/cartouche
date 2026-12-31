// La phrase écrite sur la planche : ce que va faire le Pokémon tenu, ou ce qui vient de se passer.
import { t } from "../../electron/lib/langue.cjs";
import { refusDe } from "./envoi";
import { appeler, type Partie, type Pokemon } from "./modele";

export function Message({
  vide,
  ouverte,
  visee,
  but,
  tenu,
  nouvelle,
  nomDe,
  annuler,
}: {
  /** Aucune partie sauvegardée. */
  vide: boolean;
  ouverte?: Partie;
  visee: string | null;
  /** La partie visée par le Pokémon tenu. */
  but?: Partie;
  tenu: Pokemon | null;
  nouvelle: string | null;
  nomDe: (jeu: string) => string;
  /** Absent s'il n'y a rien à annuler. */
  annuler?: () => void;
}) {
  if (tenu) {
    const nom = appeler(tenu);
    if (ouverte) {
      if (but) return t("Dépose-le d'abord dans ta banque.");
      return visee === "banque" ? t`Déposer ${nom} dans ta banque` : t("Pose-le sur « Ta banque ».");
    }
    if (but) return refusDe(but, [tenu]) ?? t`Envoyer ${nom} dans ${nomDe(but.jeu)}, ${but.nom}`;
    return t("Pose-le sur un jeu ou dans une boîte.");
  }
  if (nouvelle)
    return (
      <>
        <span role="status">{nouvelle}</span>
        {annuler && <button onClick={annuler}>{t("Annuler")}</button>}
      </>
    );
  return vide
    ? t("Tes parties sauvegardées viendront ici.")
    : t("Glisse un Pokémon sur un jeu pour l'envoyer.");
}
