import { useRef, useState } from "react";
import { agir, type Etat } from "../pont";
import { famille, Retour, useClavier, useEspeces } from "./commun";
import { combien, refus } from "../../electron/lib/favoris.cjs";
import { t } from "../../electron/lib/langue.cjs";
import { Modele } from "../Pokemon";
import { chercher } from "../Favoris";

/** Sur l'écran de départ, comme dans Ironmon-Tracker : un clic les change. */
export function MesFavoris({ etat, ouvrir }: { etat: Etat; ouvrir: () => void }) {
  const tout = useEspeces();
  const favoris = etat.reglages.favoris.slice(0, combien(famille(etat).famille));
  return (
    <button className="cadre favoris-t" onClick={ouvrir}>
      {t("Mes favoris")}
      <span>
        {tout && favoris.map((n) => <Modele key={n} jeu={tout.jeu} nom={`${n}-0-0-0`} texte="" />)}
        {!favoris.length && <i>+</i>}
      </span>
    </button>
  );
}

export function PageFavoris({ etat, fermer }: { etat: Etat; fermer: () => void }) {
  const tout = useEspeces();
  const [saisi, setV] = useState("");
  const champ = useRef<HTMLInputElement>(null);
  useClavier();
  const x = famille(etat);
  const niveau = String(x.run?.options?.ironmon);
  const choisis = etat.reglages.favoris;
  const max = combien(x.famille);
  const par = new Map(tout?.l.map((e) => [e.id, e]));
  const legendaire = choisis.some((n) => par.get(n)?.legendaire);
  const poser = (l: number[]) => {
    agir("reglerFavoris", l);
    setV("");
    champ.current?.focus();
  };
  return (
    <div className="cadre page-t">
      <h3>{t`Mes favoris (${Math.min(choisis.length, max)} sur ${max})`}</h3>
      {choisis.map((numero, i) => {
        const espece = par.get(numero);
        const non = espece && refus(x.famille, niveau, i, espece);
        return (
          espece && (
            <p className="detail" key={numero}>
              <b>{espece.nom}</b>
              {non && <span className="moins">{t(non)}</span>}
              <button
                aria-label={t`Retirer ${espece.nom} des favoris`}
                onClick={() => poser(choisis.filter((y) => y !== numero))}
              >
                ×
              </button>
            </p>
          )
        );
      })}
      {choisis.length < max && (
        <input
          ref={champ}
          type="text"
          aria-label={t("Chercher un Pokémon")}
          placeholder={t("Chercher un Pokémon")}
          value={saisi}
          spellCheck={false}
          autoFocus
          onChange={(e) => setV(e.target.value)}
        />
      )}
      {tout && choisis.length < max && (
        <div className="trouves-t">
          {chercher(tout.l, saisi, choisis).map((espece) => (
            <button
              key={espece.id}
              disabled={espece.legendaire && legendaire}
              onClick={() => poser([...choisis, espece.id])}
            >
              {espece.nom}
            </button>
          ))}
        </div>
      )}
      <Retour fermer={fermer} />
    </div>
  );
}
