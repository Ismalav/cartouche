// Pendant une partie : la fiche à côté du jeu, et le menu qui s'ouvre par-dessus avec Échap.
import { useEffect, useState } from "react";
import { placer } from "../electron/lib/plan.cjs";
import { t } from "../electron/lib/langue.cjs";
import { LeverStrict } from "./ModeStrict";
import { nomEtat } from "./Sauvegardes";
import { phraseEffacer, type Question } from "./pont";
import { agir, chrono, type Etat, type Fiche, type Jeu, type Reglages } from "./pont";
import { Choix } from "./Choix";
import { Curseur } from "./Curseur";
import { memeImage, ReglagesImage } from "./Graphismes";
import { PageTouches } from "./Touches";
import { premier } from "./navigation";
import { Raccourcis } from "./Raccourcis";
import { SoulLink } from "./SoulLink";
import { PanneauLien } from "./tracker/PanneauLien";
import { Starter } from "./tracker/Starter";
import { Tracker } from "./tracker/Tracker";

/** Taille de la page : la fiche se place exactement dans le trou laissé par la fenêtre du jeu. */
function useTaille() {
  const lire = () => [innerWidth, innerHeight] as const;
  const [x, setX] = useState(lire);
  useEffect(() => {
    const mesurer = () => setX(lire());
    addEventListener("resize", mesurer);
    return () => removeEventListener("resize", mesurer);
  }, []);
  return x;
}

export function Partie({
  etat,
  regler,
  demander,
  dire,
}: {
  etat: Etat;
  regler: <K extends keyof Reglages>(k: K, v: Reglages[K]) => void;
  demander: (q: Question) => void;
  dire: (x: string) => void;
}) {
  const session = etat.session!;
  const [fiche, setFiche] = useState<Fiche | null>(null);
  const [largeur, hauteur] = useTaille();
  const plan = placer(largeur, hauteur, session);
  // Sur DS, la disposition « large » laisse cette place vide quand il n'y a pas de fiche.
  const libre =
    etat.lien?.code && !plan.fiche && session.console === "ds" && session.disposition === "large"
      ? placer(largeur, hauteur, { ...session, fiche: true }).fiche
      : null;
  const taille = libre ? Math.max(11.5, Math.min(libre.l / 25, libre.h / 29)) : 0;
  const run = etat.runs.find((x) => x.id === session.run);
  useEffect(() => {
    window.cartouche.surFiche(setFiche);
  }, []);
  return (
    <div className="partie" data-couche>
      {!session.menu && session.integre && plan.fiche && (
        <aside
          style={{
            left: plan.fiche.x,
            top: plan.fiche.y,
            width: plan.fiche.l,
            height: plan.fiche.h,
            fontSize: Math.max(11.5, Math.min(plan.fiche.l / 31, plan.fiche.h / 34)),
          }}
        >
          <Tracker f={fiche} etat={etat} regler={regler} />
        </aside>
      )}
      {!session.menu && session.integre && libre && etat.lien && (
        <aside style={{ left: libre.x, top: libre.y, width: libre.l, height: libre.h, fontSize: taille }}>
          <PanneauLien
            lien={etat.lien}
            jeu={run?.jeu ?? ""}
            theme={etat.reglages.trackerTheme}
            hauteur={libre.h / taille}
          />
        </aside>
      )}
      {(session.menu || !session.integre) && (
        <Menu etat={etat} regler={regler} demander={demander} dire={dire} />
      )}
    </div>
  );
}

/** Les pages des créateurs du défi, en anglais : tout y est, avec les cas particuliers. */
export const LiensRegles = () => (
  <p className="liens">
    {t("Règles complètes :")}{" "}
    <button className="lien" onClick={() => agir("ouvrirRegles", 0)}>
      {t("générales")}
    </button>{" "}
    <button className="lien" onClick={() => agir("ouvrirRegles", 1)}>
      {t("propres à chaque jeu")}
    </button>
  </p>
);

const EMPLACEMENTS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const premierLibre = (pris: { n: number }[]) => EMPLACEMENTS.find((n) => !pris.some((e) => e.n === n)) ?? 1;

function Parametres({
  etat,
  regler,
  fermer,
}: {
  etat: Etat;
  regler: <K extends keyof Reglages>(k: K, v: Reglages[K]) => void;
  fermer: () => void;
}) {
  const session = etat.session!;
  const { reglages } = etat;
  useEffect(premier, []);
  const run = etat.runs.find((r) => r.id === session.run);
  const enIronmon = !!run?.regles;
  const jeu = etat.jeux.find((j) => j.cle === run?.jeu);
  const [avant] = useState(jeu?.graphismes);
  const [touches, setTouches] = useState(false);
  const ecrans: [string, string][] = [
    ["large", t("Grand et petit")],
    ["incruste", t("Petit dans le grand")],
    ["cote", t("Côte à côte")],
    ["hybride", session.console === "ds" ? t("L'un sur l'autre") : t("Hybride")],
    ["unique", t("Un seul")],
  ];
  if (touches)
    return (
      <PageTouches
        etat={etat}
        fermer={() => {
          setTouches(false);
          requestAnimationFrame(premier);
        }}
      />
    );
  return (
    <>
      <div>
        <h2>{t("Paramètres")}</h2>
        <Choix
          premier
          nom={t("Son")}
          valeur={reglages.son}
          choix={[
            [true, t("Activé")],
            [false, t("Coupé")],
          ]}
          changer={(v) => regler("son", v)}
        />
        <Curseur nom={t("Volume")} valeur={reglages.volume} changer={(v) => regler("volume", v)} />
        <Choix
          nom={t("Affichage")}
          valeur={reglages.fenetre}
          choix={[
            [false, t("Plein écran")],
            [true, t("Fenêtré")],
          ]}
          changer={(v) => regler("fenetre", v)}
        />
        {!session.unEcran && (
          <Choix
            nom={t("Écrans du jeu")}
            valeur={session.disposition}
            choix={ecrans}
            changer={(v) => regler("disposition", v)}
          />
        )}
        <div className="ligne">
          <div>
            <strong>{t("Touches du jeu")}</strong>
          </div>
          <button onClick={() => setTouches(true)}>{t("Changer les touches")}</button>
        </div>
        {jeu && <ReglagesImage jeu={jeu} rendusDs={etat.rendusDs} />}
        {enIronmon && (
          <Choix
            nom={t("Fiche du Pokémon")}
            valeur={reglages.fiche}
            choix={[
              [true, t("Affichée")],
              [false, t("Cachée")],
            ]}
            changer={(v) => regler("fiche", v)}
          />
        )}
        {enIronmon && (
          <Choix
            nom={t("Images des Pokémon")}
            valeur={reglages.images}
            choix={[
              ["3d", "3D"],
              ["2d", "2D"],
            ]}
            changer={(v) => regler("images", v)}
          />
        )}
        <div className="barre">
          <button data-retour onClick={fermer}>
            {t("Retour")}
          </button>
          {jeu && avant && !memeImage(avant, jeu.graphismes) && (
            <button
              className="fort"
              data-start={t("Appliquer l'image")}
              onClick={() => agir("appliquerReglages")}
            >
              {t("Appliquer l'image")}
            </button>
          )}
        </div>
      </div>
      <Raccourcis etat={etat} />
    </>
  );
}

/** Le jeu reprend dès qu'un objet est choisi, avec l'objet dans le sac. */
function ObjetsEnJeu({ jeu, fermer }: { jeu: Jeu; fermer: () => void }) {
  return (
    <div className="boite objets-en-jeu">
      <h2>{t("Objets d'événement")}</h2>
      {jeu.objetsEvenement.map(({ numero, nom, pokemon, lieu }, rang) => (
        <div className="ligne" key={numero}>
          <div>
            <strong>{nom}</strong>
            <p>
              {pokemon}, {lieu}
            </p>
          </div>
          <button data-premier={rang ? undefined : ""} onClick={() => agir("donnerObjetEnJeu", numero)}>
            {t("Prendre")}
          </button>
        </div>
      ))}
      <div className="barre">
        <button data-retour onClick={fermer}>
          {t("Retour")}
        </button>
      </div>
    </div>
  );
}

function Menu({
  etat,
  regler,
  demander,
  dire,
}: {
  etat: Etat;
  regler: <K extends keyof Reglages>(k: K, v: Reglages[K]) => void;
  demander: (q: Question) => void;
  dire: (x: string) => void;
}) {
  const session = etat.session!;
  const run = etat.runs.find((x) => x.id === session.run);
  const jeu = etat.jeux.find((x) => x.cle === run?.jeu);
  const reglages = etat.reglages;
  const [emplacement, setN] = useState(() => premierLibre(run?.emplacements ?? []));
  const [parametres, setParametres] = useState(false);
  const [salon, setSalon] = useState(false);
  const [objets, setObjets] = useState(false);
  const [image] = useState(() => `etat://ecran/${Date.now()}`);
  const [apercu, setVu] = useState(false);
  const enregistrer = async () => {
    if (await agir("sauver", emplacement)) dire(t("Partie sauvegardée."));
  };
  const sauvegarder = () =>
    plein
      ? demander({
          titre: t("Remplacer cette sauvegarde ?"),
          texte: `${occupe(emplacement)}. ${t("L'ancienne sera perdue.")}`,
          oui: t("Remplacer"),
          faire: enregistrer,
        })
      : enregistrer();
  const occupe = (x: number) => {
    const e = run?.emplacements.find((y) => y.n === x);
    return !e ? nomEtat(x) : e.nom ? `${x}. ${e.nom}` : nomEtat(x);
  };
  const plein = run?.emplacements.some((e) => e.n === emplacement);
  const chargeable = run?.emplacements.some((e) => e.n === emplacement && !e.depassee);
  const relancer = () => {
    const lancer = () => agir("relancer");
    if (run?.finie || (run?.ephemere && !reglages.prevenir)) return lancer();
    demander({
      titre: t("Lancer une nouvelle tentative ?"),
      texte: run?.ephemere ? phraseEffacer([run.nom]) : t("Cette run est gardée dans Sauvegardes."),
      oui: t("Nouvelle tentative"),
      faire: lancer,
      nePlus: run?.ephemere ? () => regler("prevenir", false) : undefined,
    });
  };
  const redemarrer = () =>
    demander({
      titre: t("Redémarrer le jeu ?"),
      texte: t("Tu repars de ta dernière sauvegarde faite dans le jeu."),
      oui: t("Redémarrer"),
      faire: () => agir("redemarrer"),
    });
  return (
    <div className="pause">
      <img alt="" src={image} onLoad={() => setVu(true)} style={{ opacity: apercu ? undefined : 0 }} />
      {parametres && (
        <div className="boite large-boite parametres">
          <Parametres
            etat={etat}
            regler={regler}
            fermer={() => {
              setParametres(false);
              requestAnimationFrame(premier);
            }}
          />
        </div>
      )}
      {salon && (
        <div className="boite salon-soul">
          <SoulLink
            lien={etat.lien}
            jeu={jeu?.cle ?? ""}
            dire={dire}
            demander={demander}
            fermer={() => {
              setSalon(false);
              requestAnimationFrame(premier);
            }}
          />
        </div>
      )}
      {objets && (
        <ObjetsEnJeu
          jeu={jeu!}
          fermer={() => {
            setObjets(false);
            requestAnimationFrame(premier);
          }}
        />
      )}
      {!parametres && !salon && !objets && (
        <div className={"boite" + (run?.regles ? " large-boite" : "")}>
          <div>
            <h2>{run?.finie ? t`${run.nom} est terminée` : run?.nom}</h2>
            {run?.finie && (run.ephemere || run.gardee) && (
              <p className="sort">
                {run.gardee ? t("Gardée dans Sauvegardes.") : t("Effacée en quittant, statistiques gardées.")}
              </p>
            )}
            <div className="menu-jeu">
              {run?.finie && (
                <button className="fort" data-premier onClick={relancer}>
                  {t("Nouvelle tentative")}
                </button>
              )}
              {session.integre && (
                <button
                  className={run?.finie ? undefined : "fort"}
                  data-retour
                  data-premier={run?.finie ? undefined : ""}
                  onClick={() => agir("reprendre")}
                >
                  {t("Reprendre")}
                </button>
              )}
              {run?.finie && (run.ephemere || run.gardee) && (
                <button onClick={() => agir("garder", run.id, !run.gardee)}>
                  {run.gardee ? t("Ne pas garder") : t("Garder cette run")}
                </button>
              )}
              {!run?.finie && run?.options && <button onClick={relancer}>{t("Nouvelle tentative")}</button>}
              {!run?.strict && <button onClick={redemarrer}>{t("Redémarrer le jeu")}</button>}
              <button data-y={t("Paramètres")} onClick={() => setParametres(true)}>
                {t("Paramètres")}
              </button>
              <button onClick={() => setSalon(true)}>{t("Nuzlocke et Soul Link")}</button>
              {!!jeu?.objetsEvenement.length && !run?.strict && !run?.regles && (
                <button onClick={() => setObjets(true)}>{t("Objets d'événement")}</button>
              )}
              <button onClick={() => agir("quitter")}>{t("Retour à l'accueil")}</button>
            </div>
            <Choix
              nom={t("Vitesse")}
              valeur={session.vitesse}
              choix={session.vitesses.map((v): [number, string] => [v, `x${v}`])}
              changer={(v) => agir("vitesse", v)}
            />
            <div className="compteurs">
              <div>
                <strong>{chrono(session.temps)}</strong>
                <span>{t("Temps de jeu")}</span>
              </div>
              <div>
                <strong>{run?.morts}</strong>
                <span>{(run?.morts ?? 0) > 1 ? t("Morts") : t("Mort")}</span>
              </div>
              <div className="commandes">
                <button
                  aria-label={t("Enlever une mort")}
                  disabled={!run?.morts}
                  onClick={() => agir("morts", session.run, -1)}
                >
                  −1
                </button>
                <button aria-label={t("Ajouter une mort")} onClick={() => agir("morts", session.run, 1)}>
                  {t("+1 mort")}
                </button>
              </div>
            </div>
            {run?.limite && (
              <div className="compteurs">
                <div>
                  <strong>{run.limite.nom ? t`Niveau ${run.limite.niveau}` : t("Terminé")}</strong>
                  <span>
                    {run.limite.nom
                      ? t`Maximum avant ${run.limite.nom}, ${run.limite.lieu.toLowerCase()}`
                      : t("Dernier boss battu")}
                  </span>
                </div>
                <div className="commandes">
                  <button
                    aria-label={t("Revenir au boss précédent")}
                    disabled={!run.limite.rang}
                    onClick={() => agir("boss", session.run, -1)}
                  >
                    −1
                  </button>
                  <button disabled={!run.limite.nom} onClick={() => agir("boss", session.run, 1)}>
                    {t("Boss battu")}
                  </button>
                </div>
              </div>
            )}
            {run?.soins && (
              <div className="compteurs">
                <div>
                  <strong>
                    {run.soins.faits}/{run.soins.max}
                  </strong>
                  <span>{t("Soins au Centre")}</span>
                </div>
                <div className="commandes">
                  <button
                    aria-label={t("Enlever un soin")}
                    disabled={!run.soins.faits}
                    onClick={() => agir("soins", session.run, -1)}
                  >
                    −1
                  </button>
                  <button aria-label={t("Ajouter un soin")} onClick={() => agir("soins", session.run, 1)}>
                    +1
                  </button>
                  <button aria-pressed={run.soins.plus} onClick={() => agir("soinPlus", session.run)}>
                    {t("8e badge")}
                  </button>
                  {run.soins.ligue !== null && (
                    <button
                      aria-pressed={run.soins.ligue}
                      onClick={() => agir("soinPlus", session.run, "ligue")}
                    >
                      {t("Ligue battue")}
                    </button>
                  )}
                </div>
              </div>
            )}
            <div className="commandes">
              <div
                className="segments gauche emplacements"
                data-pages={t("Emplacement")}
                role="radiogroup"
                aria-label={t("Emplacement")}
              >
                {EMPLACEMENTS.map((x) => (
                  <button
                    key={x}
                    role="radio"
                    aria-checked={x === emplacement}
                    className={run?.emplacements.some((e) => e.n === x) ? "plein" : undefined}
                    title={occupe(x)}
                    onClick={() => setN(x)}
                  >
                    {x}
                  </button>
                ))}
              </div>
              <button onClick={sauvegarder}>{t("Sauvegarder")}</button>
              <button disabled={!chargeable || run?.strict} onClick={() => agir("charger", emplacement)}>
                {t("Charger")}
              </button>
            </div>
            {run?.strict && (
              <div className="depart">
                <p>{t("Mode strict : chargement bloqué.")}</p>
                <div className="commandes">
                  <LeverStrict run={run.id} demander={demander} />
                </div>
              </div>
            )}
            {run?.options && (
              <div className="depart">
                <p>
                  {jeu?.depart
                    ? t("Les nouvelles tentatives sautent l'intro.")
                    : t("Sauvegarde d'abord dans le jeu, juste avant le starter.")}
                </p>
                <div className="commandes">
                  <button
                    onClick={async () => {
                      if (await agir("garderDepart")) dire(t("Les nouvelles tentatives sautent l'intro."));
                    }}
                  >
                    {jeu?.depart ? t("Commencer d'ici") : t("Sauter l'intro")}
                  </button>
                  {jeu?.depart && (
                    <button onClick={() => agir("oublierDepart", jeu.cle)}>{t("Ne plus sauter")}</button>
                  )}
                </div>
              </div>
            )}
          </div>
          {run?.regles && (
            <div className="regles">
              {etat.tirage && <Starter x={etat.tirage} />}
              <LiensRegles />
              {run.regles.map((x) => (
                <section key={x.nom}>
                  <h3>{t`Règles ${x.nom}`}</h3>
                  <ul>
                    {x.regles.map((y) => (
                      <li key={y}>{y}</li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
