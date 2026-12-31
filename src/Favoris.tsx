import { useEffect, useRef, useState } from "react";
import { PetiteImage } from "./Pokemon";
import { agir } from "./pont";
import { combien, refus } from "../electron/lib/favoris.cjs";
import { t } from "../electron/lib/langue.cjs";

export type Espece = { id: number; nom: string; total: number; legendaire: boolean };

const simple = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** Huit Pokémon au plus dont le nom contient ce qui est écrit, ceux qui commencent pareil d'abord. */
export const chercher = (especes: Espece[], texte: string, sauf: number[]) => {
  const cherche = simple(texte.trim());
  if (!cherche) return [];
  return especes
    .filter((e) => simple(e.nom).includes(cherche) && !sauf.includes(e.id))
    .sort((a, b) => Number(simple(b.nom).startsWith(cherche)) - Number(simple(a.nom).startsWith(cherche)))
    .slice(0, 8);
};

/** Les favoris d'IronMon : si l'un d'eux est proposé en starter, on a le droit de le choisir. */
export function Favoris({
  choisis,
  jeu,
  niveau,
  nomNiveau,
  fermer,
}: {
  choisis: number[];
  jeu: { nom: string; famille: string };
  niveau: string;
  nomNiveau: string;
  fermer: () => void;
}) {
  const max = combien(jeu.famille);
  const boite = useRef<HTMLDialogElement>(null);
  const [tout, setTout] = useState<{ jeu: string; l: Espece[] } | null>(null);
  const [texte, setV] = useState("");
  useEffect(() => {
    boite.current?.showModal();
    agir("especes").then((x) => (x?.l ? setTout(x) : boite.current?.close()));
  }, []);
  const par = new Map(tout?.l.map((e) => [e.id, e]));
  const leg = choisis.some((n) => par.get(n)?.legendaire);
  const plein = choisis.length >= max;
  const trouves = tout ? chercher(tout.l, texte, choisis) : [];
  const poser = (l: number[]) => agir("reglerFavoris", l);
  const image = (e: Espece) => <PetiteImage jeu={tout!.jeu} nom={`${e.id}-0-0-0`} />;
  return (
    <dialog ref={boite} onClose={fermer} className="favoris">
      <h2>{t("Mes favoris IronMon")}</h2>
      <p>{t`${max} au plus, dont un légendaire. Proposé en starter, tu peux le prendre.`}</p>
      <p className="droit">
        <strong>{t`${
          choisis.filter((n, i) => {
            const e = par.get(n);
            return e && !refus(jeu.famille, niveau, i, e);
          }).length
        } sur ${max}`}</strong>{" "}
        {t`Affiché pour IronMon ${nomNiveau}.`}
      </p>
      {!tout ? (
        <p role="status">{t("Lecture des Pokémon de ton jeu…")}</p>
      ) : (
        <>
          <ul className="choisis">
            {choisis.map((numero, i) => {
              const espece = par.get(numero);
              const non = espece && refus(jeu.famille, niveau, i, espece);
              return (
                espece && (
                  <li key={numero}>
                    <button
                      className={non ? "refuse" : undefined}
                      title={t("Retirer")}
                      aria-label={t`Retirer ${espece.nom} des favoris`}
                      onClick={() => poser(choisis.filter((x) => x !== numero))}
                    >
                      {image(espece)}
                      <strong>{espece.nom}</strong>
                      <span>{non ? t(non) : t("Compte")}</span>
                    </button>
                  </li>
                )
              );
            })}
          </ul>
          <input
            type="text"
            className="champ"
            aria-label={t("Chercher un Pokémon")}
            placeholder={plein ? t("Retire un favori d'abord") : t("Chercher un Pokémon")}
            disabled={plein}
            value={texte}
            spellCheck={false}
            autoFocus
            onChange={(e) => setV(e.target.value)}
          />
          {texte.trim() && !trouves.length && <p className="souci">{t("Aucun Pokémon de ce nom.")}</p>}
          <ul className="choisis trouves">
            {trouves.map((espece) => (
              <li key={espece.id}>
                <button
                  disabled={plein || (espece.legendaire && leg)}
                  onClick={() => {
                    poser([...choisis, espece.id]);
                    setV("");
                  }}
                >
                  {image(espece)}
                  <strong>{espece.nom}</strong>
                  <span>
                    {refus(jeu.famille, niveau, 0, espece)
                      ? t(refus(jeu.famille, niveau, 0, espece)!)
                      : espece.legendaire
                        ? leg
                          ? t("Un seul légendaire")
                          : t`Légendaire, ${espece.total}`
                        : t`Total ${espece.total}`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="barre">
        <button data-retour onClick={() => boite.current?.close()}>
          {t("Fermer")}
        </button>
      </div>
    </dialog>
  );
}
