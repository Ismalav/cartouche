import { t } from "../electron/lib/langue.cjs";
import { agir, type Question } from "./pont";

/** Rend le chargement des sauvegardes à une run stricte, après confirmation. */
export const LeverStrict = ({ run, demander }: { run: string; demander: (q: Question) => void }) => (
  <button
    onClick={() =>
      demander({
        titre: t("Lever le mode strict ?"),
        texte: t("Définitif, et noté sur la run."),
        oui: t("Lever"),
        faire: () => agir("leverStrict", run),
      })
    }
  >
    {t("Lever le mode strict")}
  </button>
);
