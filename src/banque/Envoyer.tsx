// Envoyer un Pokémon, ou toute sa boîte, dans la sauvegarde d'un jeu.
import { useState, type CSSProperties } from "react";
import { t } from "../../electron/lib/langue.cjs";
import { couleurDe } from "./couleurs";
import { avertissements, refusDe } from "./envoi";
import { Fenetre } from "./Fenetre";
import { appeler, compte, type Boite, type Partie, type Pokemon } from "./modele";
import { parJeu } from "./parJeu";

export function Envoyer({
  pokemon,
  boite,
  parties,
  nomDe,
  envoyer,
  fermer,
}: {
  pokemon: Pokemon;
  boite: Boite;
  parties: Partie[];
  nomDe: (jeu: string) => string;
  envoyer: (run: string, toute: boolean) => void;
  fermer: () => void;
}) {
  const [toute, setToute] = useState(false);
  const [choisie, setChoisie] = useState<string | null>(null);
  const envoyes = toute ? boite.places.filter((place) => place !== null) : [pokemon];
  const partie = parties.find((p) => p.run === choisie);
  const nombre = compte(boite.places);
  const possible = !!partie && !refusDe(partie, envoyes);
  return (
    <Fenetre
      titre={t("Envoyer vers un jeu")}
      genre="envoyer-b"
      fermer={fermer}
      action={
        <button className="fort" disabled={!possible} onClick={() => envoyer(choisie!, toute)}>
          {t("Envoyer")}
        </button>
      }
    >
      {nombre > 1 && (
        <div className="segments" role="radiogroup" aria-label={t("Envoyer")}>
          <button role="radio" aria-checked={!toute} onClick={() => setToute(false)}>
            {appeler(pokemon)}
          </button>
          <button role="radio" aria-checked={toute} onClick={() => setToute(true)}>
            {t`Toute la boîte (${nombre})`}
          </button>
        </div>
      )}
      <ul className="jeux-b">
        {parJeu(parties).map((rayon) => {
          const refus = rayon.parties.map((destination) => refusDe(destination, envoyes));
          return (
            <li key={rayon.jeu} style={{ "--jeu": couleurDe(rayon.jeu) } as CSSProperties}>
              <strong>{nomDe(rayon.jeu)}</strong>
              {refus.every(Boolean) ? (
                <span>{refus[0]}</span>
              ) : (
                rayon.parties.map((destination, numero) => (
                  <button
                    key={destination.run}
                    disabled={!!refus[numero]}
                    title={refus[numero] ?? destination.dresseur}
                    aria-current={destination.run === choisie}
                    onClick={() => setChoisie(destination.run)}
                  >
                    {destination.nom}
                  </button>
                ))
              )}
            </li>
          );
        })}
      </ul>
      <p>{t("Il quitte ta banque. Ta sauvegarde est copiée avant.")}</p>
      {possible && avertissements(partie, envoyes).map((texte) => <p key={texte}>{texte}</p>)}
    </Fenetre>
  );
}
