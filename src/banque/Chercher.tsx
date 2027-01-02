// Chercher un Pokémon dans la banque et dans toutes les parties.
import { useMemo, useState } from "react";
import { t } from "../../electron/lib/langue.cjs";
import { TYPES } from "../types";
import { Fenetre } from "./Fenetre";
import { Dessin } from "./Place";
import { nomBoite, type Banque, type Pokemon } from "./modele";

const MAX = 24;

/** Où se trouve un Pokémon. « run » null : la banque. « boite » null : l'équipe. */
export type Lieu = { run: string | null; boite: number | null; place: number };
type Trouve = { pokemon: Pokemon; lieu: Lieu; ou: string };

/** Sans accents ni majuscules, pour comparer. */
export const simple = (texte: string) =>
  texte
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

function tous(banque: Banque, nomDe: (jeu: string) => string): Trouve[] {
  const lieux = [
    { run: null, nom: t("Banque"), equipe: [] as Pokemon[], boites: banque.boites },
    ...banque.parties.map((p) => ({ run: p.run, nom: nomDe(p.jeu), equipe: p.equipe, boites: p.boites })),
  ];
  return lieux.flatMap(({ run, nom, equipe, boites }) => [
    ...equipe.map((pokemon, place) => ({
      pokemon,
      lieu: { run, boite: null, place },
      ou: `${nom}, ${t("Équipe")}`,
    })),
    ...boites.flatMap((boite, numero) =>
      boite.places.flatMap((pokemon, place) =>
        pokemon
          ? [{ pokemon, lieu: { run, boite: numero, place }, ou: `${nom}, ${nomBoite(boite, numero)}` }]
          : [],
      ),
    ),
  ]);
}

/** Tout ce qu'on peut écrire pour le retrouver : chaque mot écrit doit s'y trouver. */
const mots = (pokemon: Pokemon) =>
  simple(
    [
      pokemon.nom,
      pokemon.surnom,
      pokemon.shiny && "shiny",
      pokemon.talent,
      pokemon.nature,
      pokemon.objet,
      ...pokemon.types.map((type) => t(TYPES[type] ?? type)),
      ...pokemon.attaques.map((attaque) => attaque.nom),
    ]
      .filter(Boolean)
      .join(" "),
  );

export function Chercher({
  banque,
  nomDe,
  choisir,
  fermer,
}: {
  banque: Banque;
  nomDe: (jeu: string) => string;
  choisir: (lieu: Lieu) => void;
  fermer: () => void;
}) {
  const [texte, setTexte] = useState("");
  const liste = useMemo(
    () =>
      tous(banque, nomDe)
        .filter(({ pokemon }) => !pokemon.oeuf)
        .map((trouve) => ({ ...trouve, mots: mots(trouve.pokemon) })),
    [banque],
  );
  const cherches = simple(texte).split(/\s+/).filter(Boolean);
  const trouves = cherches.length ? liste.filter((x) => cherches.every((mot) => x.mots.includes(mot))) : [];
  return (
    <Fenetre titre={t("Chercher")} genre="chercher-b" fermer={fermer}>
      <input
        type="text"
        className="champ"
        autoFocus
        spellCheck={false}
        aria-label={t("Chercher un Pokémon")}
        placeholder={t("Nom, type, attaque, shiny")}
        value={texte}
        onChange={(evenement) => setTexte(evenement.target.value)}
      />
      {cherches.length > 0 && !trouves.length && <p className="souci">{t("Aucun Pokémon trouvé.")}</p>}
      <ul className="choisis trouves">
        {trouves.slice(0, MAX).map(({ pokemon, lieu, ou }) => (
          <li key={`${lieu.run} ${lieu.boite} ${lieu.place}`}>
            <button onClick={() => choisir(lieu)}>
              <Dessin pokemon={pokemon} />
              <strong>{pokemon.surnom ?? pokemon.nom}</strong>
              <span>{ou}</span>
            </button>
          </li>
        ))}
      </ul>
      {trouves.length > MAX && <p>{t`${trouves.length - MAX} de plus : précise ta recherche.`}</p>}
    </Fenetre>
  );
}
