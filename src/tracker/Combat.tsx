import { t } from "../../electron/lib/langue.cjs";
import { RIEN, STATS, type Ennemi, type Moi, type Page } from "./commun";
import { Modele } from "../Pokemon";
import { Chevrons, Efficacite, Pixels, Types } from "./pictogrammes";
import { agir, type Attaque, type Fiche, type Reglages, type Run } from "../pont";
import { GENRES } from "../types";
import { Roue } from "./PageReglages";

const MARQUES = ["", "+", "–", "="];

const NOMS_MARQUES = ["Sans note", "Forte", "Faible", "Moyenne"];

/** « 16 » : le niveau où il évolue, en vert quand il y est. Sinon, il évolue autrement, ou plus du tout. */
function Evolution({ evolutions, niveau }: { evolutions: string[]; niveau: number }) {
  if (!evolutions.length) return null;
  const palier = Number(evolutions[0]);
  const texte = palier ? String(palier) : t("autre");
  return (
    <>
      {" "}
      (<b className={palier && niveau >= palier ? "plus" : "moyen"}>{texte}</b>)
    </>
  );
}

function Statistiques({ moi, ennemi, enCombat }: { moi?: Moi; ennemi?: Ennemi; enCombat: boolean }) {
  const boosts = (enCombat && (moi ? moi.boosts : ennemi?.boosts)) || null;
  const precision = boosts?.[5] ?? 0;
  const esquive = boosts?.[6] ?? 0;
  return (
    <dl className="cadre stats">
      {STATS.map((nom, i) => {
        const couleur = moi?.nature?.haut === i ? "plus" : moi?.nature?.bas === i ? "moins" : undefined;
        const boost = i > 0 ? (boosts?.[i - 1] ?? 0) : 0;
        return (
          <div key={nom}>
            <dt className={couleur}>
              {t(nom)}
              {couleur && <sup>{couleur === "plus" ? "+" : "–"}</sup>}
            </dt>
            <dd>
              <Chevrons crans={boost} texte={String(boost)} />
              {moi ? (
                <span className={couleur}>{moi.stats[i]}</span>
              ) : (
                <button
                  className={"note m" + ennemi!.marques[i]}
                  aria-label={`${t(nom)} : ${t(NOMS_MARQUES[ennemi!.marques[i]])}`}
                  onClick={() => agir("marquer", ennemi!.espece, i)}
                >
                  {MARQUES[ennemi!.marques[i]]}
                </button>
              )}
            </dd>
          </div>
        );
      })}
      {precision || esquive ? (
        <div className="total">
          <dt>
            {t("Préc.")} <Chevrons crans={precision} texte={String(precision)} />
          </dt>
          <dd>
            {t("Esq.")} <Chevrons crans={esquive} texte={String(esquive)} />
          </dd>
        </div>
      ) : (
        <div className="total">
          <dt>{t("Total")}</dt>
          <dd>{(moi ?? ennemi)?.total ?? RIEN}</dd>
        </div>
      )}
    </dl>
  );
}

function Attaques({
  pokemon,
  reglages,
  ouvrir,
  proche,
}: {
  pokemon: Moi | Ennemi;
  reglages: Reglages;
  ouvrir: (a: Attaque) => void;
  proche: boolean;
}) {
  const vides = Math.max(0, 4 - pokemon.attaques.length);
  return (
    <table className="attaques">
      <thead>
        <tr>
          <th>
            {t("Attaques")} {pokemon.apprises && `${pokemon.apprises[0]}/${pokemon.apprises[1]}`}
            {!!pokemon.prochaine && (
              <>
                {" "}
                (<b className={proche ? "moyen" : undefined}>{pokemon.prochaine}</b>)
              </>
            )}
          </th>
          <th>{t("PP")}</th>
          <th>{t("Puiss.")}</th>
          <th>{t("Préc.")}</th>
        </tr>
      </thead>
      <tbody className="cadre">
        {pokemon.attaques.map((attaque, i) => {
          const stab = attaque.genre !== "STATUS" && !!attaque.type && pokemon.types.includes(attaque.type);
          const couleur = reglages.trackerCouleurs && attaque.type ? " c-" + attaque.type.toLowerCase() : "";
          return (
            <tr key={i} className={!attaque.pp && !attaque.ancienne ? "vide-pp" : undefined}>
              <td>
                <button className={"attaque" + couleur} onClick={() => ouvrir(attaque)}>
                  {reglages.trackerIcones &&
                    (attaque.genre && attaque.genre !== "STATUS" ? (
                      <Pixels nom={attaque.genre} texte={t(GENRES[attaque.genre])} />
                    ) : (
                      <i className="sans-genre" />
                    ))}
                  <span>
                    {attaque.nom}
                    {attaque.ancienne && "*"}
                  </span>
                </button>
              </td>
              <td>{attaque.ancienne ? attaque.ppMax : attaque.pp}</td>
              <td>
                {reglages.trackerEffets && <Efficacite effet={attaque.effet} />}
                <span className={stab ? "plus" : undefined}>
                  {attaque.puissance > 1 ? attaque.puissance : RIEN}
                </span>
              </td>
              <td>{attaque.precision > 0 && attaque.precision <= 100 ? attaque.precision : RIEN}</td>
            </tr>
          );
        })}
        {Array.from({ length: vides }, (_, i) => (
          <tr key={"vide" + i}>
            <td className="vide-attaque">{RIEN}</td>
            <td />
            <td />
            <td />
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Ce que rendraient les soins du sac et, en Survival, les passages au Centre qui restent. */
function Soins({ moi, run, reglages }: { moi: Moi; run?: Run; reglages: Reglages }) {
  const soins = moi.soins;
  const reste = run?.soins ? run.soins.max - run.soins.faits : 0;
  const combien = !soins
    ? RIEN
    : reglages.trackerSoins === "pv"
      ? t`${soins.pv} PV (${soins.objets})`
      : t`${Math.round((100 * soins.pv) / moi.pvMax)} % PV (${soins.objets})`;
  return (
    <div className="cadre sous">
      <div>
        <p>{run?.soins ? t("Soins :") : t("Soins dans le sac :")}</p>
        <p>{combien}</p>
      </div>
      {run?.soins && (
        <div className="centre">
          <Pixels nom="coeur" texte={t("Centre")} />
          <p>
            <span>
              <button
                className="plus"
                aria-label={t("Un soin de plus")}
                onClick={() => agir("soins", run.id, -1)}
              >
                +
              </button>
              <button
                className="moins"
                aria-label={t("Un soin de moins")}
                onClick={() => agir("soins", run.id, 1)}
              >
                –
              </button>
            </span>
            <b className={reste <= 0 ? "moins" : undefined}>{reste}</b>
          </p>
        </div>
      )}
    </div>
  );
}

/** Une boule par Pokémon du dresseur, vide quand il est K.O. */
const Equipe = ({ equipe }: { equipe: boolean[] }) =>
  equipe.length < 2 ? null : (
    <span
      className="boules"
      role="img"
      aria-label={t`${equipe.filter(Boolean).length} sur ${equipe.length} encore debout`}
    >
      {equipe.map((debout, i) => (
        <i key={i} className={debout ? undefined : "ko"} />
      ))}
    </span>
  );

export function Principal({
  fiche,
  run,
  moi,
  reglages,
  ouvrir,
  echanger,
}: {
  fiche: Fiche;
  run?: Run;
  moi: boolean;
  reglages: Reglages;
  ouvrir: (p: Page) => void;
  echanger: () => void;
}) {
  const joueur = fiche.moi;
  const ennemi = fiche.ennemi;
  const pokemon = moi || !ennemi ? joueur : ennemi;
  const part = joueur.pv / joueur.pvMax;
  return (
    <>
      <div className="haut">
        <div className="cadre identite">
          <button
            className="portrait"
            aria-label={t`Détails de ${pokemon.nom}`}
            onClick={() => ouvrir({ genre: "pokemon" })}
          >
            <Modele jeu={fiche.jeu} nom={pokemon.image} texte="" />
            <Types types={pokemon.types} />
          </button>
          <div className="infos">
            <h3>
              {pokemon.nom} {reglages.trackerSexe && pokemon.sexe}
            </h3>
            {pokemon === joueur ? (
              <>
                <p>
                  {t("PV")}{" "}
                  <b className={part <= 0.2 ? "moins" : part <= 0.5 ? "moyen" : undefined}>
                    {joueur.pv}/{joueur.pvMax}
                  </b>
                </p>
                <p>
                  {t`N. ${joueur.niveau}`}
                  <Evolution evolutions={joueur.evolution} niveau={joueur.niveau} />
                </p>
                <p className="moyen">{joueur.objet ?? RIEN}</p>
                <p className={joueur.alerte ? "moins" : "moyen"}>{joueur.talent}</p>
              </>
            ) : (
              <>
                <p>
                  {t`N. ${ennemi!.niveau}`}
                  <Evolution evolutions={ennemi!.evolution} niveau={ennemi!.niveau} />
                </p>
                <p className="moyen">
                  {ennemi!.avant ? t`Dernière fois N. ${ennemi!.avant}` : t("Nouvelle rencontre")}
                </p>
              </>
            )}
          </div>
          <Roue ouvrir={() => ouvrir({ genre: "reglages" })} />
          {ennemi && (
            <button className="echanger" aria-label={t("Voir l'autre Pokémon")} onClick={echanger}>
              ⇄
            </button>
          )}
        </div>
        {pokemon === joueur ? (
          <Soins moi={joueur} run={run} reglages={reglages} />
        ) : (
          <div className="cadre sous">
            <div>
              <p>{t`Déjà vu : ${ennemi!.fois}`}</p>
              <Equipe equipe={ennemi!.equipe} />
            </div>
          </div>
        )}
        <Statistiques
          moi={pokemon === joueur ? joueur : undefined}
          ennemi={pokemon === joueur ? undefined : ennemi!}
          enCombat={!!ennemi}
        />
      </div>
      {pokemon === joueur && joueur.alerte && (
        <p className="alerte" role="alert">
          {joueur.alerte}
        </p>
      )}
      <Attaques
        pokemon={pokemon}
        reglages={reglages}
        ouvrir={(attaque) => ouvrir({ genre: "attaque", attaque })}
        proche={pokemon === joueur && !!joueur.prochaine && joueur.niveau + 1 >= joueur.prochaine}
      />
    </>
  );
}
