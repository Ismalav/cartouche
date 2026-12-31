import { useEffect, useRef } from "react";
import { t } from "../../electron/lib/langue.cjs";
import { agir, type Etat, type Message, type Vue } from "../pont";
import { seRetirer, suivreAmis, useReseau } from "./reseau";

/** Relie la page au réseau : les amis se connectent dès le départ, et l'échange s'affiche dès qu'il s'ouvre. */
export function useEnLigne(
  etat: Etat | null,
  vue: Vue,
  changerVue: (vue: Vue) => void,
  dire: (message: Message) => void,
) {
  const { partenaire, recues, denouement } = useReseau();
  const occupe = !!etat?.session || !!etat?.tache || !!etat?.enchaine;
  const annoncees = useRef<string[]>([]);

  useEffect(() => {
    agir("suspendreEchange").then((suspendu) => {
      if (suspendu === true)
        dire({
          genre: "info",
          texte: t("Un échange a été coupé. Il se terminera quand vous serez connectés tous les deux."),
        });
    });
  }, []);
  useEffect(() => {
    if (etat) suivreAmis(etat.enligne);
  }, [etat?.enligne]);
  useEffect(() => {
    if (etat?.session) seRetirer();
  }, [!!etat?.session]);
  useEffect(() => {
    if (partenaire && vue !== "echange" && !occupe) changerVue("echange");
    if (!partenaire && vue === "echange") changerVue("enligne");
  }, [partenaire, vue, occupe]);
  useEffect(() => {
    const nouvelle = recues.find((id) => !annoncees.current.includes(id));
    annoncees.current = recues;
    const ami = etat?.enligne.amis.find(({ id }) => id === nouvelle);
    if (ami && vue !== "enligne" && !occupe)
      dire({ genre: "info", texte: t`${ami.pseudo} te propose un échange.` });
  }, [recues]);
  useEffect(() => {
    if (!denouement) return;
    const { pseudo, conclu } = denouement;
    dire({
      genre: "info",
      texte: conclu
        ? t`Ton échange avec ${pseudo} est terminé.`
        : t`Ton échange avec ${pseudo} n'a pas eu lieu. Tu gardes ton Pokémon.`,
    });
  }, [denouement]);
}
