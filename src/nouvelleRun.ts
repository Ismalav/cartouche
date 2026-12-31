import type { Options } from "../electron/lib/catalogue.cjs";
import { t } from "../electron/lib/langue.cjs";
import { agir, phraseEffacer, remplacees, type Etat, type Question } from "./pont";

/** Lance une run, après avoir prévenu si une run IronMon doit lui laisser la place. */
export function commencerRun({
  etat,
  cle,
  options,
  prereglage,
  nom,
  demander,
  avant,
}: {
  etat: Etat;
  cle: string;
  options: Options;
  prereglage: string;
  nom?: string;
  demander: (question: Question) => void;
  avant?: () => void;
}) {
  const perdues = remplacees(etat.runs, cle, options);
  const faire = () => {
    avant?.();
    agir("nouvelleRun", { cle, options, prereglage, nom, remplace: perdues.map((run) => run.id) });
  };
  const question = { titre: t("Commencer une nouvelle run ?"), oui: t("Nouvelle run"), faire };
  if (perdues.length && etat.reglages.prevenir)
    demander({
      ...question,
      texte: phraseEffacer(perdues.map((run) => run.nom)),
      nePlus: () => agir("regler", "prevenir", false),
    });
  else faire();
}
