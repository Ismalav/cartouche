// La fiche à côté du jeu. Sa disposition, ses couleurs et ses pages de détails suivent Ironmon-Tracker
// (Besteon et ses contributeurs, licence MIT).
import { useEffect, useState } from "react";
import { chrono, perdus, type Etat, type Fiche } from "../pont";
import { type Page, type Regler } from "./commun";
import { PageReglages, Roue } from "./PageReglages";
import { MesFavoris, PageFavoris } from "./PageFavoris";
import { PageNote } from "./PageNote";
import { IRONMON } from "../../electron/lib/catalogue.cjs";
import { Starter } from "./Starter";
import { PageAttaque, PageLieu, PagePokemon } from "./PagesDetails";
import { Principal } from "./Combat";
import { Barre, MonEquipe } from "./BarreInfos";
import { t } from "../../electron/lib/langue.cjs";

/** Le chrono avance ici seconde par seconde ; chaque nouvel état le remet à l'heure exacte. */
function Chrono({ temps }: { temps: number }) {
  const [plus, setPlus] = useState(0);
  useEffect(() => {
    const debut = Date.now();
    setPlus(0);
    const m = setInterval(() => setPlus(Date.now() - debut), 1000);
    return () => clearInterval(m);
  }, [temps]);
  return <span>{chrono(temps + plus)}</span>;
}

/** Réduit le texte juste ce qu'il faut quand la fiche dépasse sa place. */
function cadrer(boite: HTMLDivElement | null) {
  if (!boite) return;
  boite.style.fontSize = "";
  for (let n = 97; n >= 60 && boite.scrollHeight > boite.clientHeight; n -= 3) boite.style.fontSize = n + "%";
}

/** L'adversaire sans ses types : on ne les connaît pas, ni ce qui en découle. */
const sansTypes = (fiche: Fiche): Fiche => ({
  ...fiche,
  moi: { ...fiche.moi, attaques: fiche.moi.attaques.map((a) => ({ ...a, effet: null })) },
  ennemi: fiche.ennemi && { ...fiche.ennemi, types: [], defenses: [] },
});

export function Tracker({ f: lue, etat, regler }: { f: Fiche | null; etat: Etat; regler: Regler }) {
  const { reglages, session, tirage } = etat;
  const fiche = lue && !reglages.trackerTypes ? sansTypes(lue) : lue;
  const run = etat.runs.find((x) => x.id === session?.run);
  const [page, setPage] = useState<Page | null>(null);
  const [echange, setEchange] = useState(false);
  const adversaire = fiche?.ennemi?.espece;
  // Un nouvel adversaire ferme la page ouverte et remet la vue habituelle.
  useEffect(() => {
    setPage((p) => (p?.genre === "pokemon" || p?.genre === "attaque" || p?.genre === "lieu" ? null : p));
    setEchange(false);
  }, [adversaire]);

  const moi = !fiche?.ennemi || reglages.trackerAdversaire === echange;
  const pokemon = fiche && (moi ? fiche.moi : fiche.ennemi!);
  const fermer = () => setPage(null);
  return (
    <div className={"tracker th-" + reglages.trackerTheme} ref={(d) => cadrer(d)}>
      {page?.genre === "reglages" ? (
        <PageReglages
          reglages={reglages}
          regler={regler}
          fermer={fermer}
          favoris={() => setPage({ genre: "favoris" })}
        />
      ) : page?.genre === "favoris" ? (
        <PageFavoris etat={etat} fermer={fermer} />
      ) : page?.genre === "note" ? (
        <PageNote {...page} fermer={fermer} />
      ) : !fiche || !pokemon ? (
        <>
          <div className="cadre identite">
            <div className="infos">
              <h3>{`IronMon ${IRONMON[run?.options?.ironmon as string]}`}</h3>
            </div>
            <Roue ouvrir={() => setPage({ genre: "reglages" })} />
          </div>
          {tirage && <Starter x={tirage} />}
          <MesFavoris etat={etat} ouvrir={() => setPage({ genre: "favoris" })} />
        </>
      ) : page?.genre === "pokemon" ? (
        <PagePokemon fiche={fiche} pokemon={pokemon} fermer={fermer} />
      ) : page?.genre === "lieu" && fiche.lieu ? (
        <PageLieu fiche={fiche} fermer={fermer} />
      ) : page?.genre === "attaque" ? (
        <PageAttaque
          attaque={page.attaque}
          stab={page.attaque.genre !== "STATUS" && pokemon.types.includes(page.attaque.type ?? "")}
          fermer={fermer}
        />
      ) : (
        <Principal
          fiche={fiche}
          run={run}
          moi={moi}
          reglages={reglages}
          ouvrir={setPage}
          echanger={() => setEchange(!echange)}
        />
      )}
      {fiche && pokemon && !page && (
        <>
          <Barre
            fiche={fiche}
            moi={moi}
            reglages={reglages}
            situer={() => setPage({ genre: "lieu" })}
            ecrire={(e) => setPage({ genre: "note", espece: e.espece, nom: e.nom, texte: e.note })}
          />
          {reglages.trackerEquipe && fiche.equipe.length > 1 && <MonEquipe fiche={fiche} />}
        </>
      )}
      {perdus(etat.lien).map((x) => (
        <p key={x.pid} className="cadre perdu">
          {t`${x.nom} : lien mort, à mettre au PC`}
        </p>
      ))}
      {reglages.trackerTemps && (
        <p className="pied">
          <Chrono temps={session?.temps ?? 0} />
          <span>{run?.numero && run.options ? t`Tentative ${run.numero}` : run?.nom}</span>
          <span>{t`${run?.morts ?? 0} K.O.`}</span>
          {run?.limite?.nom && <span>{t`Niveau max ${run.limite.niveau}`}</span>}
        </p>
      )}
    </div>
  );
}
