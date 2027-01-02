// Les Pokémon distribués autrefois par Nintendo, à prendre dans sa banque.
import { useEffect, useMemo, useState } from "react";
import { t } from "../../electron/lib/langue.cjs";
import { simple } from "./Chercher";
import { Fenetre } from "./Fenetre";
import { Dessin } from "./Place";
import { listerEvenements, type Evenement } from "./modele";

const GENERATIONS = [3, 4, 5, 6, 7];

const PAYS: Record<string, string> = { ja: "Japon", ko: "Corée", zh: "Chine" };

const nomDe = (evenement: Evenement) =>
  [evenement.oeuf && t("Œuf"), evenement.nom, evenement.shiny && "shiny"].filter(Boolean).join(" ");

const details = ({ niveau, dresseur, annee, langue }: Evenement) =>
  [t`Niveau ${niveau}`, dresseur, !dresseur.includes(String(annee)) && annee, PAYS[langue] && t(PAYS[langue])]
    .filter(Boolean)
    .join(", ");

const mots = (evenement: Evenement) =>
  simple(
    [nomDe(evenement), details(evenement), evenement.titre, ...evenement.attaques].filter(Boolean).join(" "),
  );

export function Evenements({
  generation,
  recuperer,
  fermer,
}: {
  /** Celle montrée en premier. */
  generation: number;
  /** Le texte à montrer une fois le Pokémon rangé. */
  recuperer: (evenement: Evenement) => Promise<string | undefined>;
  fermer: () => void;
}) {
  const [tous, setTous] = useState<Evenement[] | null>(null);
  const [montree, setMontree] = useState(generation);
  const [texte, setTexte] = useState("");
  const [nouvelle, setNouvelle] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  useEffect(() => void listerEvenements().then((liste) => setTous(liste ?? [])), []);

  const liste = useMemo(() => (tous ?? []).map((e) => ({ evenement: e, mots: mots(e) })), [tous]);
  const cherches = simple(texte).split(/\s+/).filter(Boolean);
  const trouves = liste.filter(
    ({ evenement, mots }) => evenement.generation === montree && cherches.every((mot) => mots.includes(mot)),
  );
  const prendre = async (evenement: Evenement) => {
    if (occupe) return;
    setOccupe(true);
    setNouvelle((await recuperer(evenement)) ?? null);
    setOccupe(false);
  };

  return (
    <Fenetre titre={t("Événements")} genre="evenements-b" fermer={fermer}>
      <div className="segments" role="radiogroup" aria-label={t("Génération")}>
        {GENERATIONS.map((choix) => (
          <button key={choix} role="radio" aria-checked={choix === montree} onClick={() => setMontree(choix)}>
            {t`Gén. ${choix}`}
          </button>
        ))}
      </div>
      <input
        type="text"
        className="champ"
        spellCheck={false}
        aria-label={t("Chercher un événement")}
        placeholder={t("Nom, attaque, année, shiny")}
        value={texte}
        onChange={(evenement) => setTexte(evenement.target.value)}
      />
      <p role="status">{nouvelle ?? t("Choisis un Pokémon : il arrive dans ta banque.")}</p>
      {tous && !trouves.length && <p className="souci">{t("Aucun événement trouvé.")}</p>}
      <ul className="choisis trouves">
        {trouves.map(({ evenement }) => (
          <li key={`${evenement.generation} ${evenement.numero}`}>
            <button title={evenement.titre || undefined} onClick={() => prendre(evenement)}>
              <Dessin pokemon={evenement} />
              <strong>{nomDe(evenement)}</strong>
              <span>
                {details(evenement)}
                <small>{evenement.attaques.join(", ") || evenement.titre}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Fenetre>
  );
}
