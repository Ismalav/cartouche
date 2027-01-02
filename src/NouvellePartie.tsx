import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { LiensRegles } from "./Partie";
import {
  active,
  conflits,
  defaut,
  DEFAUTS,
  IRONMON,
  pourJeu,
  PREREGLAGES,
  reglesIronmon,
  TOUTES,
  type Option,
} from "../electron/lib/catalogue.cjs";
import { agir, pluriel, type Etat, type Jeu, type Options, type Question } from "./pont";
import { t } from "../electron/lib/langue.cjs";

import { Icone } from "./icones";
import { Favoris } from "./Favoris";
import { Mods } from "./Mods";
import { Starters } from "./Starters";
import { combien } from "../electron/lib/favoris.cjs";
import { EntrerCode, MontrerCode, type Partage } from "./Codes";

const FOURNIS = [
  { id: "leger", nom: "Léger", aide: "Rencontres au hasard" },
  { id: "nuzlocke", nom: "Nuzlocke", aide: "Morts définitives, limites de niveau" },
  { id: "hardcore", nom: "Hardcore", aide: "Dresseurs +30 %" },
  { id: "chaos", nom: "Chaos", aide: "Tout au hasard" },
].map((p) => ({ ...p, options: PREREGLAGES[p.id] }));

const AIDES_IRONMON: Record<string, string> = {
  standard: "Une capture par route, mort définitive.",
  ultimate: "6 Pokémon pour toute la run.",
  kaizo: "Un seul Pokémon à la fois.",
  survie: "Kaizo avec 10 soins.",
};

const egales = (a: Options, b: Options) => TOUTES.every((d) => a[d.id] === b[d.id]);

/** Les réglages d'une nouvelle partie : le jeu d'origine, ou un préréglage du randomiseur. */
export function NouvellePartie({
  etat,
  jeu,
  lancer,
  fermer,
  demander,
}: {
  etat: Etat;
  jeu: Jeu;
  /** Sans réglages : le jeu d'origine. */
  lancer: (prereglage: string, options: Options | null, nom: string) => void;
  fermer: () => void;
  demander: (q: Question) => void;
}) {
  const [options, setO] = useState<Options>(
    () => etat.runs.find((r) => r.jeu === jeu.cle && r.options)?.options ?? PREREGLAGES.hardcore,
  );
  const [vanilla, setVanilla] = useState(() => etat.runs.find((r) => r.jeu === jeu.cle)?.options === null);
  const [base, setBase] = useState("");
  const [nom, setNom] = useState("");
  const [cat, setCat] = useState("starters");
  const [nommer, setNommer] = useState<{ id?: string; nom: string } | null>(null);
  const cats = useMemo(() => pourJeu(jeu.famille), [jeu.famille]);
  const ironmon = useMemo(
    () => reglesIronmon(jeu.famille).map((p) => ({ ...p, aide: AIDES_IRONMON[p.niveau] })),
    [jeu.famille],
  );
  // Une version à moi d'un préréglage fourni prend sa place dans la liste.
  const caches = etat.reglages.prereglagesCaches;
  const fournis = FOURNIS.filter((p) => !caches.includes(p.id)).map((prereglage) => {
    const a = etat.mesPrereglages.find((x) => x.id === prereglage.id);
    return a ? { ...a, aide: t("Ma version") } : prereglage;
  });
  const estFourni = (id?: string) => FOURNIS.some((p) => p.id === id);
  const miens = etat.mesPrereglages
    .filter((p) => !estFourni(p.id))
    .map((p) => ({ ...p, aide: t("Mon préréglage") }));
  const tous = [...fournis, ...ironmon, ...miens];
  // Deux préréglages peuvent avoir les mêmes réglages : celui qu'on vient de prendre passe devant.
  const memes = vanilla ? [] : tous.filter((p) => egales(p.options, options));
  const choisi = memes.find((p) => p.id === base) ?? memes.at(0);
  const mien = etat.mesPrereglages.find((p) => p.id === choisi?.id);
  const modifie = !vanilla && !choisi && [...fournis, ...etat.mesPrereglages].find((p) => p.id === base);
  const soucis = vanilla ? [] : conflits(options, jeu.famille);
  const categorie = cats.find((x) => x.id === cat) ?? cats[0];
  const changes = (x: typeof categorie) =>
    x.options.filter((d) => active(d, options, jeu.famille) && options[d.id] !== defaut(d)).length;
  const modifiees = changes(categorie);
  const changer = (id: string, v: Options[string]) => setO({ ...options, [id]: v });
  const [partage, setPartage] = useState<Partage | null>(null);
  const [entrer, setEntrer] = useState(false);
  const [favoris, setFavoris] = useState(false);
  const [mods, setMods] = useState(false);
  const [detail, setDetail] = useState(false);
  const niveau = vanilla ? undefined : ironmon.find((p) => p.niveau === options.ironmon);
  const prendre = (prereglage: { id: string; options: Options }) => {
    setO(prereglage.options);
    setBase(prereglage.id);
    setVanilla(false);
  };
  const supprimable = (id?: string) => tous.some((p) => p.id === id) && !ironmon.some((p) => p.id === id);
  const supprimer = ({ id, nom }: { id: string; nom: string }) =>
    demander({
      titre: t`Supprimer « ${t(nom)} » ?`,
      texte: estFourni(id)
        ? t("Tes runs ne changent pas. Tu pourras le remettre.")
        : t("Tes runs ne changent pas."),
      oui: t("Supprimer"),
      faire: () => agir("supprimerPrereglage", id),
    });
  const carte = (
    prereglage: { id: string; nom: string; aide: string; options: Options },
    genre: string,
    i = 1,
  ) => (
    <div className="place-preset" role="presentation" key={prereglage.id}>
      <button
        role="radio"
        aria-checked={prereglage === choisi}
        data-premier={(choisi ? prereglage === choisi : !vanilla && !i) ? "" : undefined}
        className={"preset p-" + genre}
        onClick={() => prendre(prereglage)}
      >
        <strong>{t(prereglage.nom)}</strong>
        <span>{t(prereglage.aide)}</span>
      </button>
      <button
        className="oter"
        data-hors-parcours
        tabIndex={-1}
        title={t("Supprimer")}
        aria-label={t`Supprimer « ${t(prereglage.nom)} »`}
        onClick={() => supprimer(prereglage)}
      >
        <Icone nom="retirer" />
      </button>
    </div>
  );
  const partager = async () => {
    const nom = choisi?.nom ?? t("Personnalisé");
    const code = await agir("codePrereglage", { nom, options });
    if (typeof code === "string")
      setPartage({
        titre: t`Partager « ${nom} »`,
        aide: t("À coller dans Nouvelle partie, « Entrer un code ». Mêmes réglages, autre hasard."),
        code,
      });
  };

  return (
    <section className="page large">
      <h1>{t("Nouvelle partie")}</h1>
      {jeu.hack && <p>{t("Les ROM hacks sont en bêta.")}</p>}
      <div className="presets" role="radiogroup" aria-label={t("Préréglage")}>
        <button
          role="radio"
          aria-checked={vanilla}
          data-premier={vanilla ? "" : undefined}
          className="preset p-vanilla"
          onClick={() => setVanilla(true)}
        >
          <strong>Vanilla</strong>
          <span>{t("Le jeu d'origine")}</span>
        </button>
        {fournis.map((p, i) => carte(p, p.id, i))}
        {!!ironmon.length && (
          <button
            role="radio"
            aria-checked={!!niveau && !miens.includes(choisi as any)}
            data-premier={niveau && niveau === choisi ? "" : undefined}
            className="preset p-ironmon"
            onClick={() => {
              if (!niveau || !ironmon.includes(choisi as any)) prendre(niveau ?? ironmon[0]);
            }}
          >
            <strong>IronMon</strong>
            <span>{t("Quatre difficultés")}</span>
          </button>
        )}
        {miens.map((p) => carte(p, "mien"))}
        <button className="preset p-mien" disabled={vanilla} onClick={() => setNommer({ nom: "" })}>
          <strong>{t("Créer le mien")}</strong>
          <span>{t("À partir des réglages affichés")}</span>
        </button>
      </div>
      {niveau && (
        <div className="difficulte">
          <div>
            <h2>{t("Difficulté")}</h2>
            <p>{t(niveau.aide)}</p>
            <LiensRegles />
          </div>
          <div className="barre">
            <div className="segments gauche" role="radiogroup" aria-label={t("Difficulté")}>
              {ironmon.map((prereglage) => (
                <button
                  key={prereglage.id}
                  role="radio"
                  aria-checked={prereglage === niveau}
                  onClick={() => prendre(prereglage)}
                >
                  {IRONMON[prereglage.niveau]}
                </button>
              ))}
            </div>
            <button
              onClick={() => setFavoris(true)}
            >{t`Mes favoris (${Math.min(etat.reglages.favoris.length, combien(jeu.famille))} sur ${combien(jeu.famille)})`}</button>
          </div>
        </div>
      )}
      {!vanilla && (
        <div className="barre fine">
          {modifie && (
            <button
              onClick={() => agir("garderPrereglage", { id: modifie.id, options })}
            >{t`Enregistrer dans « ${t(modifie.nom)} »`}</button>
          )}
          {!choisi && <button onClick={() => setNommer({ nom: "" })}>{t("Garder comme nouveau")}</button>}
          {mien && (
            <>
              <button onClick={() => setNommer({ id: mien.id, nom: mien.nom })}>{t("Renommer")}</button>
              {estFourni(mien.id) && (
                <button
                  onClick={() => {
                    agir("rendrePrereglage", mien.id);
                    setO(PREREGLAGES[mien.id]);
                  }}
                >
                  {t("Rendre l'original")}
                </button>
              )}
            </>
          )}
          {choisi && supprimable(choisi.id) && (
            <button onClick={() => supprimer(choisi)}>{t("Supprimer")}</button>
          )}
          {!!caches.length && (
            <button onClick={() => agir("remettrePrereglages")}>{t("Remettre ceux d'origine")}</button>
          )}
          <button
            aria-expanded={detail}
            data-y={detail ? t("Cacher les réglages") : t("Régler en détail")}
            onClick={() => {
              setDetail(!detail);
              if (!detail)
                requestAnimationFrame(() =>
                  document.querySelector(".cats")?.scrollIntoView({ block: "start", behavior: "smooth" }),
                );
            }}
          >
            {detail ? t("Cacher les réglages") : t("Régler en détail")}
          </button>
          <button onClick={partager}>{t("Partager un code")}</button>
          <button onClick={() => setEntrer(true)}>{t("Entrer un code")}</button>
          {!choisi && <span>{t("Pas encore gardés.")}</span>}
        </div>
      )}
      {detail && !vanilla && (
        <div className="deux cats">
          <ul className="runs" data-pages={t("Catégorie")}>
            {cats.map((x) => {
              const nombre = changes(x);
              return (
                <li key={x.id}>
                  <button
                    aria-current={x.id === categorie.id}
                    onFocus={() => setCat(x.id)}
                    onClick={() => setCat(x.id)}
                  >
                    <strong>{t(x.nom)}</strong>
                    {!!nombre && <span aria-label={pluriel(nombre, "changement")}>{nombre}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="reglages" key={categorie.id}>
            <div className="entete">
              <div>
                <h2>{t(categorie.nom)}</h2>
                {categorie.aide && <p>{t(categorie.aide)}</p>}
              </div>
              <button
                disabled={!modifiees}
                onClick={() =>
                  setO({
                    ...options,
                    ...Object.fromEntries(categorie.options.map((d) => [d.id, DEFAUTS[d.id]])),
                  })
                }
              >
                {t("Remettre d'origine")}
              </button>
            </div>
            {categorie.options
              .filter((d) => d.type !== "espece" && active(d, options, jeu.famille))
              .map((d) => (
                <Fragment key={d.id}>
                  <Ligne option={d} valeur={options[d.id]} changer={(v) => changer(d.id, v)} />
                  {d.id === "StartersMod" && options.StartersMod === "CUSTOM" && (
                    <Starters jeu={jeu} options={options} changer={changer} />
                  )}
                </Fragment>
              ))}
          </div>
        </div>
      )}
      <div className="barre fixe">
        <input
          type="text"
          className="champ"
          aria-label={t("Nom de la partie")}
          placeholder={t("Nom de la partie")}
          value={nom}
          maxLength={40}
          spellCheck={false}
          onChange={(evenement) => setNom(evenement.target.value)}
        />
        <button
          className="fort"
          data-start={t("Jouer")}
          disabled={!!soucis.length}
          onClick={() => lancer(choisi?.nom ?? "Personnalisé", vanilla ? null : options, nom)}
        >
          {vanilla ? t("Commencer") : t("Créer la run et jouer")}
        </button>
        {jeu.console === "3ds" && <button onClick={() => setMods(true)}>Mods</button>}
        <button data-retour onClick={fermer}>
          {t("Retour")}
        </button>
        <p role="status">
          {vanilla
            ? t`${jeu.nom}, sans rien changer.`
            : ((soucis[0] && t(soucis[0])) ??
              t`${pluriel(
                cats.reduce((s, x) => s + changes(x), 0),
                "changement",
              )} sur ${jeu.nom}. Préréglage : ${t(choisi?.nom ?? "Personnalisé")}.`)}
        </p>
      </div>
      {mods && <Mods jeu={jeu} fermer={() => setMods(false)} />}
      {favoris && (
        <Favoris
          choisis={etat.reglages.favoris}
          jeu={jeu}
          niveau={options.ironmon as string}
          nomNiveau={niveau?.nom.replace("IronMon ", "") ?? ""}
          fermer={() => setFavoris(false)}
        />
      )}
      {partage && <MontrerCode {...partage} fermer={() => setPartage(null)} />}
      {entrer && (
        <EntrerCode
          fermer={() => setEntrer(false)}
          prereglage={(choisi) => {
            prendre(choisi);
          }}
        />
      )}
      {nommer && (
        <Nommer
          {...nommer}
          fermer={() => setNommer(null)}
          valider={async (nom) => {
            const id = await agir("garderPrereglage", nommer.id ? { id: nommer.id, nom } : { nom, options });
            if (id) {
              setBase(id);
              setNommer(null);
            }
          }}
        />
      )}
    </section>
  );
}

function Ligne({
  option,
  valeur,
  changer,
}: {
  option: Option;
  valeur: Options[string];
  changer: (v: Options[string]) => void;
}) {
  return (
    <div className={"ligne" + (option.si ? " sous" : "")}>
      <div>
        <strong>{t(option.nom)}</strong>
        {option.aide && <p>{t(option.aide)}</p>}
      </div>
      {option.type === "oui" ? (
        <button
          role="switch"
          aria-checked={!!valeur}
          aria-label={t(option.nom)}
          onClick={() => changer(!valeur)}
        >
          {valeur ? t("Oui") : t("Non")}
        </button>
      ) : option.type === "choix" ? (
        <div className="segments" role="radiogroup" aria-label={t(option.nom)}>
          {option.choix!.map(([x, texte]) => (
            <button key={x} role="radio" aria-checked={valeur === x} onClick={() => changer(x)}>
              {t(texte)}
            </button>
          ))}
        </div>
      ) : (
        <div className="niveau">
          <input
            type="range"
            aria-label={t(option.nom)}
            min={option.min}
            max={option.max}
            step={option.pas}
            value={Number(valeur)}
            onChange={(e) => changer(Number(e.target.value))}
          />
          <output>
            {option.min! < 0 && Number(valeur) > 0 ? "+" : ""}
            {String(valeur)}
            {option.unite}
          </output>
        </div>
      )}
    </div>
  );
}

function Nommer({
  id,
  nom,
  valider,
  fermer,
}: {
  id?: string;
  nom: string;
  valider: (nom: string) => void;
  fermer: () => void;
}) {
  const [saisi, setV] = useState(nom);
  const boite = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    boite.current?.showModal();
  }, []);
  return (
    <dialog ref={boite} onClose={fermer}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (saisi.trim()) valider(saisi);
        }}
      >
        <h2>{id ? t("Renommer le préréglage") : t("Garder ces réglages")}</h2>
        <input
          type="text"
          className="champ"
          aria-label={t("Nom du préréglage")}
          placeholder={t("Exemple : Run vidéo")}
          value={saisi}
          maxLength={30}
          autoFocus
          onChange={(e) => setV(e.target.value)}
        />
        <div className="barre">
          <button className="fort" disabled={!saisi.trim()}>
            {t("Garder")}
          </button>
          <button type="button" data-retour onClick={() => boite.current?.close()}>
            {t("Annuler")}
          </button>
        </div>
      </form>
    </dialog>
  );
}
