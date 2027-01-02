import { useEffect, useRef, useState } from "react";
import { chercher, type Espece } from "./Favoris";
import { PetiteImage } from "./Pokemon";
import { agir, type Jeu, type Options } from "./pont";
import { ORIGINE } from "../electron/lib/favoris.cjs";
import { dernierPokemon } from "../electron/lib/familles.cjs";
import { t } from "../electron/lib/langue.cjs";

const PLACES = ["Starter1", "Starter2", "Starter3"];
const CLASSIQUES = Object.values(ORIGINE)
  .concat([[1, 4, 7]])
  .flat();
const HASARD = 0;
const DORIGINE = -1;

/** Les trois starters : choisis par le joueur, d'origine ou tirés au hasard. */
export function Starters({
  jeu,
  options,
  changer,
}: {
  jeu: Jeu;
  options: Options;
  changer: (place: string, numero: number) => void;
}) {
  const [especes, setEspeces] = useState<Espece[] | null>(null);
  const [ouverte, setOuverte] = useState<number | null>(null);
  useEffect(() => {
    agir("especes", jeu.cle).then((lues) => lues?.l && setEspeces(lues.l));
  }, [jeu.cle]);
  if (!especes) return <p role="status">{t("Lecture des Pokémon de ton jeu…")}</p>;
  const nom = (numero: number) => especes.find((e) => e.id === numero)?.nom;
  const origine = ORIGINE[jeu.famille];
  const choisis = PLACES.map((place) => Number(options[place]));
  /** Le Pokémon de chaque place, 0 au hasard. */
  const presents = choisis.map((numero, i) => (numero === DORIGINE ? origine[i] : numero));
  return (
    <>
      <ul className="choisis starters-choisis">
        {presents.map((numero, i) => {
          const absent = numero > dernierPokemon(jeu.famille);
          return (
            <li key={PLACES[i]}>
              <button className={absent ? "refuse" : undefined} onClick={() => setOuverte(i)}>
                {numero && !absent ? <Image jeu={jeu} numero={numero} /> : <i aria-hidden="true">?</i>}
                <strong>{absent ? t("Absent de ce jeu") : (nom(numero) ?? t("Au hasard"))}</strong>
                <span>{choisis[i] === DORIGINE ? t("D'origine") : t`Remplace ${nom(origine[i]) ?? ""}`}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {ouverte !== null && (
        <ChoixStarter
          jeu={jeu}
          especes={especes}
          pris={presents}
          origineLibre={
            origine[ouverte] !== undefined &&
            !presents.some((numero, i) => i !== ouverte && numero === origine[ouverte])
          }
          choisir={(numero) => changer(PLACES[ouverte], numero)}
          fermer={() => setOuverte(null)}
        />
      )}
    </>
  );
}

const Image = ({ jeu, numero }: { jeu: Jeu; numero: number }) => (
  <PetiteImage jeu={jeu.cle} nom={`${numero}-0-0-0`} />
);

function ChoixStarter({
  jeu,
  especes,
  pris,
  origineLibre,
  choisir,
  fermer,
}: {
  jeu: Jeu;
  especes: Espece[];
  pris: number[];
  /** Faux si le starter d'origine de cette place est déjà pris par une autre. */
  origineLibre: boolean;
  choisir: (numero: number) => void;
  fermer: () => void;
}) {
  const boite = useRef<HTMLDialogElement>(null);
  const [texte, setTexte] = useState("");
  useEffect(() => boite.current?.showModal(), []);
  const proposes = texte.trim()
    ? chercher(especes, texte, pris)
    : especes.filter((e) => CLASSIQUES.includes(e.id) && !pris.includes(e.id));
  const prendre = (numero: number) => {
    choisir(numero);
    boite.current?.close();
  };
  return (
    <dialog ref={boite} onClose={fermer} className="favoris">
      <h2>{t("Choisir un starter")}</h2>
      <input
        type="text"
        className="champ"
        aria-label={t("Chercher un Pokémon")}
        placeholder={t("Chercher un Pokémon")}
        value={texte}
        spellCheck={false}
        autoFocus
        onChange={(e) => setTexte(e.target.value)}
      />
      {!proposes.length && <p className="souci">{t("Aucun Pokémon de ce nom.")}</p>}
      <ul className="choisis trouves">
        {proposes.map((espece) => (
          <li key={espece.id}>
            <button onClick={() => prendre(espece.id)}>
              <Image jeu={jeu} numero={espece.id} />
              <strong>{espece.nom}</strong>
              <span>{espece.legendaire ? t`Légendaire, ${espece.total}` : t`Total ${espece.total}`}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="barre">
        <button onClick={() => prendre(HASARD)}>{t("Au hasard")}</button>
        <button disabled={!origineLibre} onClick={() => prendre(DORIGINE)}>
          {t("D'origine")}
        </button>
        <button data-retour onClick={() => boite.current?.close()}>
          {t("Annuler")}
        </button>
      </div>
    </dialog>
  );
}
