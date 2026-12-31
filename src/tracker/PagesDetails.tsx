import { type Attaque, type Fiche } from "../pont";
import { Ligne, Retour, RIEN, type Ennemi, type Moi } from "./commun";
import { t } from "../../electron/lib/langue.cjs";
import { Modele } from "../Pokemon";
import { Pixels, Types } from "./pictogrammes";
import { GENRES } from "../types";

const MULTIPLES: [number, string][] = [
  [4, "×4"],
  [2, "×2"],
  [0.5, "×½"],
  [0.25, "×¼"],
  [0, "×0"],
];

export function PagePokemon({
  fiche,
  pokemon,
  fermer,
}: {
  fiche: Fiche;
  pokemon: Moi | Ennemi;
  fermer: () => void;
}) {
  const evolue = pokemon.evolution.map((x) => (Number(x) ? t`au niveau ${x}` : t("autrement")));
  return (
    <div className="cadre page-t">
      <div className="entete">
        <div>
          <h3>{pokemon.nom}</h3>
          <Ligne nom={t("Total")}>{pokemon.total ?? RIEN}</Ligne>
          <Ligne nom={t("Évolue")}>{evolue[0] ?? RIEN}</Ligne>
          {"natureNom" in pokemon && (
            <>
              <Ligne nom={t("Nature")}>{pokemon.natureNom ?? RIEN}</Ligne>
              {pokemon.soins && <Ligne nom={t("Contre les statuts")}>{pokemon.soins.etats}</Ligne>}
            </>
          )}
        </div>
        <div className="portrait">
          <Modele jeu={fiche.jeu} nom={pokemon.image} texte="" />
          <Types types={pokemon.types} />
        </div>
      </div>
      {!!pokemon.niveaux.length && (
        <>
          <h4>{t("Apprend une attaque au niveau")}</h4>
          <p className="niveaux">
            {pokemon.niveaux.map((palier, i) => (
              <i key={i} className={palier <= pokemon.niveau ? "moins" : undefined}>
                {palier}
              </i>
            ))}
          </p>
        </>
      )}
      {!!pokemon.types.length && (
        <>
          <h4>{t("Dégâts reçus")}</h4>
          {MULTIPLES.map(([multiple, texte]) => {
            const concernes = pokemon.defenses.filter((d) => d[1] === multiple);
            return concernes.length ? (
              <div className="defense" key={multiple}>
                <b>{texte}</b>
                <Types types={concernes.map((d) => d[0])} />
              </div>
            ) : null;
          })}
        </>
      )}
      {"vues" in pokemon && !!pokemon.vues.length && (
        <>
          <h4>{t("Attaques déjà vues")}</h4>
          <p>{pokemon.vues.join(", ")}</p>
        </>
      )}
      <Retour fermer={fermer} />
    </div>
  );
}

/** Les Pokémon sauvages déjà vus à cet endroit pendant la run. */
export function PageLieu({ fiche, fermer }: { fiche: Fiche; fermer: () => void }) {
  return (
    <div className="cadre page-t">
      <h3>{fiche.lieu!.nom}</h3>
      {!fiche.lieu!.vus.length && <p>{t("Aucun Pokémon sauvage vu ici.")}</p>}
      <div className="vus-t">
        {fiche.lieu!.vus.map((x) => (
          <p key={x.image}>
            <Modele jeu={fiche.jeu} nom={x.image} texte="" />
            <span>{x.nom}</span>
            <b>{t`N. ${[...new Set(x.niveaux)].join("–")}`}</b>
          </p>
        ))}
      </div>
      <Retour fermer={fermer} />
    </div>
  );
}

export function PageAttaque({
  attaque,
  stab,
  fermer,
}: {
  attaque: Attaque;
  stab: boolean;
  fermer: () => void;
}) {
  return (
    <div className="cadre page-t">
      <div className="entete">
        <h3>{attaque.nom}</h3>
        {attaque.type && <Types types={[attaque.type]} />}
      </div>
      <Ligne nom={t("Catégorie")}>
        {attaque.genre ? t(GENRES[attaque.genre]) : RIEN}{" "}
        {attaque.genre && attaque.genre !== "STATUS" && <Pixels nom={attaque.genre} />}
      </Ligne>
      <Ligne nom={t("PP")}>{attaque.ppMax}</Ligne>
      <Ligne nom={t("Puissance")}>
        {attaque.puissance > 1 ? attaque.puissance : RIEN}
        {stab && attaque.puissance > 1 && (
          <span className="plus"> {t`${Math.round(attaque.puissance * 1.5)} avec son type`}</span>
        )}
      </Ligne>
      <Ligne nom={t("Précision")}>
        {attaque.precision > 0 && attaque.precision <= 100 ? `${attaque.precision} %` : RIEN}
      </Ligne>
      {attaque.effet !== null && <Ligne nom={t("Contre l'autre Pokémon")}>{`×${attaque.effet}`}</Ligne>}
      <Retour fermer={fermer} />
    </div>
  );
}
