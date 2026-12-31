// La fiche du Pokémon regardé, toujours là à côté des boîtes.
import { useEffect, useState, type CSSProperties } from "react";
import { region, t } from "../../electron/lib/langue.cjs";
import type { Etat } from "../pont";
import { Icone } from "../icones";
import { jouerCri } from "../sons";
import { STATS } from "../tracker/commun";
import { Vivant, type GesteVoulu } from "../modele3d/Vivant";
import { IconeType, TYPES } from "../types";
import { court } from "../Vignette";
import { Sceau } from "../Cadeau";
import { Oeuf } from "./Place";
import { notice, typeDe, type Notice, type Pokemon } from "./modele";

/** Au-delà, la barre est pleine. */
const BASE_AU_BOUT = 160;

const jour = (date: string | number) => new Date(date).toLocaleDateString(region(), { dateStyle: "medium" });

type Onglet = "resume" | "stats" | "infos";
const ONGLETS: [Onglet, string][] = [
  ["resume", "Résumé"],
  ["stats", "Stats"],
  ["infos", "Infos"],
];

/** Où est le Pokémon en ce moment. Sans couleur : dans la banque. */
type Ici = { nom: string; couleur?: string };

/** Ce que le Pokédex d'un jeu 3DS du joueur en dit. */
function useNotice(pokemon: Pokemon | null, langue: string) {
  const [lue, setLue] = useState<{ espece: number; notice: Notice } | null>(null);
  const espece = pokemon?.oeuf ? undefined : pokemon?.espece;
  const jeu = pokemon?.image.jeu ?? null;
  useEffect(() => {
    if (!espece) return;
    let voulue = true;
    notice(espece, jeu).then((recue) => {
      if (voulue && typeof recue === "object") setLue({ espece, notice: recue });
    });
    return () => {
      voulue = false;
    };
  }, [espece, jeu, langue]);
  return lue?.espece === espece ? (lue?.notice ?? null) : null;
}

export function Fiche({
  pokemon,
  etat,
  ici,
  vide,
}: {
  pokemon: Pokemon | null;
  etat: Etat;
  ici?: Ici;
  /** La banque n'a encore aucun Pokémon. */
  vide?: boolean;
}) {
  const [onglet, setOnglet] = useState<Onglet>("resume");
  const dex = useNotice(pokemon, etat.langue);
  if (!pokemon)
    return (
      <aside className="fiche-b t-vide">
        <p>{vide ? t("Copie ici les Pokémon de tes parties.") : t("Place vide")}</p>
      </aside>
    );
  if (pokemon.oeuf)
    return (
      <aside className="fiche-b t-vide">
        <Oeuf />
        <NomDuPokemon nom={t("Œuf")} />
      </aside>
    );
  return (
    <aside className={`fiche-b ${typeDe(pokemon)}${pokemon.cadeau ? " unique" : ""}`}>
      <Portrait pokemon={pokemon} categorie={dex?.categorie} />
      <div className="identite-b">
        <NomDuPokemon nom={pokemon.surnom ?? pokemon.nom} shiny={pokemon.shiny} />
        <div className="types-b">
          {pokemon.types.map((type) => (
            <span key={type} className={`t-${type.toLowerCase()}`}>
              <IconeType nom={type} />
              {t(TYPES[type] ?? type)}
            </span>
          ))}
          {pokemon.cadeau && <Sceau version={pokemon.cadeau.version} />}
        </div>
      </div>
      <div className="onglets-b" data-onglets={t("Fiche")} data-hors-parcours>
        {ONGLETS.map(([id, nom]) => (
          <button key={id} aria-current={id === onglet} onClick={() => setOnglet(id)}>
            {t(nom)}
          </button>
        ))}
      </div>
      <div className="contenu-b">
        {onglet === "resume" && <Resume pokemon={pokemon} />}
        {onglet === "stats" && <Statistiques pokemon={pokemon} />}
        {onglet === "infos" && <Infos pokemon={pokemon} dex={dex} etat={etat} />}
      </div>
      {ici && (
        <p className="ici-b" style={{ "--jeu": ici.couleur } as CSSProperties}>
          {t`En ce moment : ${ici.nom}`}
        </p>
      )}
    </aside>
  );
}

/** Le nombre de lettres règle la taille : un nom long doit tenir sur une ligne. */
const NomDuPokemon = ({ nom, shiny }: { nom: string; shiny?: boolean }) => (
  <h2 style={{ "--lettres": nom.length + (shiny ? 2 : 0) } as CSSProperties}>
    {nom}
    {shiny && <i className="shiny" title="Shiny" />}
  </h2>
);

function Portrait({ pokemon, categorie }: { pokemon: Pokemon; categorie?: string }) {
  const { image } = pokemon;
  const [geste, setGeste] = useState<GesteVoulu | null>(null);
  return (
    <div className="portrait-b">
      <p>
        {t`N° ${String(pokemon.espece).padStart(3, "0")}`}
        {pokemon.surnom && <b>{pokemon.nom}</b>}
        <span>{categorie}</span>
      </p>
      <strong>
        <small>{t("Niv.")}</small> {pokemon.niveau}
        {pokemon.sexe && <i>{pokemon.sexe}</i>}
      </strong>
      {image.jeu && (
        <Vivant key={image.nom} jeu={image.jeu} nom={image.nom} texte={pokemon.nom} geste={geste} />
      )}
      <button
        className="cri-b"
        data-cri={t("Cri")}
        data-hors-parcours
        aria-label={t("Cri")}
        title={t("Cri")}
        onClick={() => {
          setGeste({ nom: "cri" });
          jouerCri(`etat://cri/${image.jeu}/${pokemon.espece}`);
        }}
      >
        <Icone nom="cri" />
      </button>
    </div>
  );
}

/** La nature monte une statistique et en baisse une autre. */
const sensDe = ({ effetNature }: Pokemon, i: number) =>
  effetNature?.haut === i ? "monte" : effetNature?.bas === i ? "baisse" : undefined;

const Jauge = ({ base }: { base: number }) => (
  <i className="jauge" style={{ "--plein": Math.min(1, base / BASE_AU_BOUT) } as CSSProperties} />
);

const Resume = ({ pokemon }: { pokemon: Pokemon }) => (
  <>
    <dl className="resume-b">
      {[
        [t("Talent"), pokemon.talent],
        [t("Nature"), pokemon.nature],
        [t("Objet"), pokemon.objet ?? t("Aucun")],
      ].map(([nom, valeur]) => (
        <div key={nom}>
          <dt>{nom}</dt>
          <dd>{valeur}</dd>
        </div>
      ))}
    </dl>
    <div className="duo-b">
      <ul className="barres-b">
        {STATS.map((nom, i) => (
          <li key={nom} className={sensDe(pokemon, i)}>
            <span>{t(nom)}</span>
            <Jauge base={pokemon.base[i]} />
            <b>{pokemon.stats[i]}</b>
          </li>
        ))}
      </ul>
      <ul className="attaques-b">
        {pokemon.attaques.map((attaque) => (
          <li key={attaque.id} className={`t-${attaque.type.toLowerCase()}`}>
            <span>{attaque.nom}</span>
            <small>
              {attaque.pp}/{attaque.ppMax}
            </small>
          </li>
        ))}
      </ul>
    </div>
  </>
);

const Statistiques = ({ pokemon }: { pokemon: Pokemon }) => (
  <table className="stats-b">
    <thead>
      <tr>
        <th />
        <th>{t("Stat")}</th>
        <th colSpan={2}>{t("Base")}</th>
        <th>{t("IV")}</th>
        <th>{t("EV")}</th>
      </tr>
    </thead>
    <tbody>
      {STATS.map((nom, i) => (
        <tr key={nom} className={sensDe(pokemon, i)}>
          <th>{t(nom)}</th>
          <td>
            <b>{pokemon.stats[i]}</b>
          </td>
          <td>{pokemon.base[i]}</td>
          <td>
            <Jauge base={pokemon.base[i]} />
          </td>
          <td>{pokemon.individuelles[i]}</td>
          <td>{pokemon.effort[i]}</td>
        </tr>
      ))}
    </tbody>
  </table>
);

function Infos({ pokemon, dex, etat }: { pokemon: Pokemon; dex: Notice | null; etat: Etat }) {
  const { venu, cadeau } = pokemon;
  // Un cadeau récupéré ne vient d'aucune partie.
  const copie = venu && !venu.ami && (venu.run || !cadeau);
  const jeuDuDex = etat.jeux.find((jeu) => jeu.cle === dex?.jeu);
  const longues = [t("Rencontre"), t("Copié de"), t("Échangé avec")];
  const lignes: [string, string | null][] = [
    [t("Dresseur"), pokemon.dresseur],
    [t("N° ID"), String(pokemon.numeroDresseur).padStart(5, "0")],
    [t("Jeu"), pokemon.origine],
    [t("Ball"), pokemon.ball],
    [t("Rencontre"), [pokemon.lieu, pokemon.date && jour(pokemon.date)].filter(Boolean).join(", ")],
    [t("Échangé avec"), venu?.ami ? [venu.ami, jour(venu.date)].join(", ") : null],
    [t("Copié de"), copie ? [venu.run ?? t("un fichier"), jour(venu.date)].join(", ") : null],
  ];
  return (
    <>
      <dl className="infos-b">
        {lignes
          .filter(([, valeur]) => valeur)
          .map(([nom, valeur]) => (
            <div key={nom} className={longues.includes(nom) ? "large" : undefined}>
              <dt>{nom}</dt>
              <dd>{valeur}</dd>
            </div>
          ))}
      </dl>
      {cadeau && <blockquote className="dex-b">{cadeau.histoire}</blockquote>}
      {dex?.texte && (
        <blockquote className="dex-b">
          {dex.texte}
          {jeuDuDex && <cite>{t`Pokédex de ${court(jeuDuDex)}`}</cite>}
        </blockquote>
      )}
    </>
  );
}
