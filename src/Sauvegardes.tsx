import { useEffect, useState } from "react";
import {
  agir,
  duree,
  nomPrereglage,
  pluriel,
  quand,
  type Etat,
  type Jeu,
  type Limite,
  type Question,
} from "./pont";
import { t } from "../electron/lib/langue.cjs";
import { LeverStrict } from "./ModeStrict";
import { Nom } from "./Nom";

/** « Y » tout seul ne se lit pas comme un titre. */
const phraseLimite = (limite: Limite) =>
  limite.nom
    ? t`Limite de niveau : ${limite.niveau} avant ${limite.nom}, ${limite.lieu.toLowerCase()}. Boss battus : ${limite.rang} sur ${limite.total}.`
    : t("Tous les boss sont battus.");

export const nomEtat = (n: number, nom?: string) =>
  nom || (n === 0 ? t("Rapide") : n === 10 ? t("Reprise") : t`Emplacement ${n}`);

export function Sauvegardes({
  etat,
  jeu,
  fermer,
  demander,
  statistiques,
  importer,
  objets,
  arrivee,
}: {
  objets: (run: string) => void;
  statistiques: () => void;
  importer: () => void;
  /** La partie qui vient d'être importée. */
  arrivee: string | null;
  etat: Etat;
  jeu: Jeu;
  fermer: () => void;
  demander: (q: Question) => void;
}) {
  const runs = etat.runs.filter((r) => r.jeu === jeu.cle && !r.allegee);
  const [id, setId] = useState(runs[0]?.id);
  const run = runs.find((x) => x.id === id) ?? runs[0];
  const [seed, setSeed] = useState<string | null>(null);
  useEffect(() => setSeed(null), [run?.id]);
  useEffect(() => {
    if (arrivee) setId(arrivee);
  }, [arrivee]);
  if (!run)
    return (
      <section className="page">
        <h1>{t("Sauvegardes")}</h1>
        <p>{t("Aucune run.")}</p>
        <div className="barre">
          <button data-retour onClick={fermer}>
            {t("Retour")}
          </button>
          {!jeu.libre && <button onClick={importer}>{t("Importer une sauvegarde")}</button>}
        </div>
      </section>
    );
  return (
    <section className="page">
      <h1>{t("Sauvegardes")}</h1>
      <div className="deux">
        <ul className="runs">
          {runs.map((x, i) => (
            <li key={x.id}>
              <button
                data-premier={i === 0 ? "" : undefined}
                aria-current={x.id === run.id}
                onFocus={() => setId(x.id)}
                onClick={() => setId(x.id)}
              >
                <strong>{x.nom}</strong>
                <span>
                  {nomPrereglage(x)}, {duree(x.temps)}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div>
          <Nom
            de={run.id}
            nom={run.nom}
            titre={t("Nom de la run")}
            garder={(v) => agir("renommer", run.id, v)}
          />
          <p>
            {t`${nomPrereglage(run)}, créée le ${quand(run.creee)}. Temps de jeu : ${duree(run.temps)}. ${pluriel(run.morts, "mort")}.`}
            {!!run.mods?.length && ` Mods : ${run.mods.join(", ")}.`}
            {run.strict
              ? " " + t("Mode strict : chargement bloqué.")
              : run.strictLeve
                ? " " + t("Mode strict levé en cours de route.")
                : ""}
          </p>
          {run.limite && <p>{phraseLimite(run.limite)}</p>}
          <div className="barre">
            <button className="fort" data-start={t("Continuer")} onClick={() => agir("jouer", run.id)}>
              {t("Continuer")}
            </button>
            {!!jeu.objetsEvenement.length && !run.strict && !run.ephemere && (
              <button onClick={() => objets(run.id)}>{t("Objets d'événement")}</button>
            )}
            {run.options && (
              <button
                onClick={() =>
                  demander({
                    titre: t("Ouvrir le journal ?"),
                    texte: t("Il contient tous les spoilers."),
                    oui: t("Ouvrir quand même"),
                    faire: () => agir("ouvrirJournal", run.id),
                  })
                }
              >
                {t("Journal (spoilers)")}
              </button>
            )}
            {run.options && (
              <button onClick={async () => setSeed(String(await agir("seed", run.id)))}>
                {seed ? t`Seed : ${seed}` : t("Voir la seed")}
              </button>
            )}
            <button
              role="switch"
              aria-checked={!!run.definitif}
              onClick={() => agir("mortsDefinitives", run.id, !run.definitif)}
            >
              {run.definitif ? t("Morts définitives : oui") : t("Morts définitives : non")}
            </button>
            {run.strict && <LeverStrict run={run.id} demander={demander} />}
            {run.options && run.options.portes !== "origine" && (
              <button
                onClick={() =>
                  demander({
                    titre: t("Remettre les bâtiments en place ?"),
                    texte: t(
                      "Ta sauvegarde du jeu est gardée. Les sauvegardes instantanées ne pourront plus être chargées.",
                    ),
                    oui: t("Remettre en place"),
                    faire: () => agir("batimentsOrigine", run.id),
                  })
                }
              >
                {t("Je suis bloqué")}
              </button>
            )}
            <button
              onClick={() =>
                demander({
                  titre: t`Supprimer ${run.nom} ?`,
                  texte: t("Tu peux la restaurer dans Options."),
                  oui: t("Supprimer"),
                  faire: () => agir("supprimerRun", run.id),
                })
              }
            >
              {t("Supprimer")}
            </button>
          </div>
          <div className="etats">
            {run.emplacements.map((emplacement) => (
              <div className="etat" key={emplacement.n}>
                {emplacement.image ? (
                  <img alt="" src={`etat://image/${run.id}/${emplacement.n}?${emplacement.date}`} />
                ) : (
                  <div className="sansimage">{t("Pas d'image")}</div>
                )}
                <Nom
                  de={`${run.id}/${emplacement.n}`}
                  nom={emplacement.nom ?? ""}
                  vide={nomEtat(emplacement.n)}
                  titre={t("Nom de la sauvegarde")}
                  petit
                  garder={(v) => agir("renommerEtat", run.id, emplacement.n, v)}
                />
                <span>{quand(emplacement.date)}</span>
                <span>
                  {emplacement.depassee ? t("D'avant la banque") : t`${duree(emplacement.temps)} de jeu`}
                </span>
                <div className="barre">
                  <button
                    disabled={emplacement.depassee || (run.strict && !(emplacement.n === 10 && run.reprise))}
                    onClick={() => agir("jouer", run.id, emplacement.n)}
                  >
                    {t("Charger")}
                  </button>
                  <button
                    onClick={() =>
                      demander({
                        titre: t("Supprimer cette sauvegarde ?"),
                        texte: t("Elle quitte la liste."),
                        oui: t("Supprimer"),
                        faire: () => agir("supprimerEtat", run.id, emplacement.n),
                      })
                    }
                  >
                    {t("Supprimer")}
                  </button>
                </div>
              </div>
            ))}
            {!run.emplacements.length && <p>{t("Aucune sauvegarde instantanée.")}</p>}
          </div>
        </div>
      </div>
      <div className="barre">
        <button data-retour onClick={fermer}>
          {t("Retour")}
        </button>
        {!jeu.libre && (
          <>
            <button data-y={t("Statistiques")} onClick={statistiques}>
              {t("Statistiques")}
            </button>
            <button onClick={importer}>{t("Importer une sauvegarde")}</button>
          </>
        )}
      </div>
    </section>
  );
}
