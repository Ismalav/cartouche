import { useEffect, useRef, type ReactNode } from "react";
import { t } from "../../electron/lib/langue.cjs";

/** La fenêtre des outils de la banque : un titre, un contenu, un bouton pour fermer. */
export function Fenetre({
  titre,
  genre,
  fermer,
  action,
  children,
}: {
  titre: string;
  genre: string;
  fermer: () => void;
  /** Bouton principal, à côté de « Fermer ». */
  action?: ReactNode;
  children: ReactNode;
}) {
  const boite = useRef<HTMLDialogElement>(null);
  useEffect(() => boite.current?.showModal(), []);
  return (
    <dialog ref={boite} onClose={fermer} className={`fenetre-b ${genre}`}>
      <h2>{titre}</h2>
      {children}
      <div className="barre">
        {action}
        <button data-retour onClick={() => boite.current?.close()}>
          {t("Fermer")}
        </button>
      </div>
    </dialog>
  );
}
