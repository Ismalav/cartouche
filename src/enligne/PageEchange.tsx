// L'échange : la fiche de celui qu'on regarde, tes boîtes, et la table où chacun pose son Pokémon.
import { useEffect, useState } from "react";
import { t } from "../../electron/lib/langue.cjs";
import { ToutesLesBoites } from "../banque/Boites";
import { Fiche } from "../banque/Fiche";
import { useGlisser } from "../banque/glisser";
import { appeler, ouvrirBoites, typeDe, type Banque, type Place, type Pokemon } from "../banque/modele";
import { Outil } from "../banque/Outil";
import { Dessin } from "../banque/Place";
import { Rangement } from "../banque/Rangement";
import { Icone } from "../icones";
import { premier } from "../navigation";
import type { Etat } from "../pont";
import type { EtatEchange } from "./echange";
import { Fin } from "./Fin";
import { echangeEnCours, quitterEchange, useReseau } from "./reseau";

export function PageEchange({ etat }: { etat: Etat }) {
  const { echange, partenaire } = useReseau();
  return echange && partenaire ? <Table etat={etat} echange={echange} pseudo={partenaire.pseudo} /> : null;
}

function Table({ etat, echange, pseudo }: { etat: Etat; echange: EtatEchange; pseudo: string }) {
  const { mien, ou, sien, jeValide, etape } = echange;
  const [banque, setBanque] = useState<Banque | null>(null);
  const [rang, setRang] = useState(0);
  const [place, setPlace] = useState(0);
  const [regarde, setRegarde] = useState<"boite" | "mien" | "sien">("boite");
  const [survolee, setSurvolee] = useState<number | null>(null);
  /** La place d'où glisse le Pokémon. */
  const [tiree, setTiree] = useState<Place | null>(null);
  const [toutes, setToutes] = useState(false);
  useEffect(() => {
    ouvrirBoites().then((ouverte) => setBanque(ouverte ?? null));
  }, [etat.langue]);
  useEffect(() => {
    if (!echange.banque) return;
    setBanque(echange.banque);
    setRegarde("boite");
  }, [echange.banque]);
  useEffect(() => {
    if (banque && !toutes) requestAnimationFrame(premier);
  }, [!!banque, toutes]);
  useEffect(() => {
    if (sien) setRegarde("sien");
  }, [sien]);

  const boites = banque?.boites ?? [];
  const boite = boites[rang];
  const choisi = boite?.places[place] ?? null;
  const survole = survolee === null ? null : (boite?.places[survolee] ?? null);
  const montre = survole ?? { boite: choisi, mien, sien }[regarde];
  const libre = etape === "choix" && !jeValide;
  const poser = (lieu: Place) => {
    const pokemon = boites[lieu.boite].places[lieu.place];
    if (libre && pokemon) echangeEnCours()?.poser(lieu, pokemon);
  };
  const { glisse, cible, saisir, main } = useGlisser({
    accepte: (visee) => visee === "table" && libre,
    lacher: (visee) => {
      setTiree(null);
      if (visee && tiree) poser(tiree);
    },
    tourner: (sens) => setRang((rang + sens + boites.length) % boites.length),
  });
  const partie = tiree ?? ou;

  return (
    <section className="page banque echange">
      <nav className="outils-b">
        <h1>{t("Échange")}</h1>
        <Outil icone="banque" nom={t("Boîtes")} faire={() => setToutes(true)} />
        <Outil
          icone="echanger"
          nom={t("Proposer")}
          y
          bloque={!libre || !choisi || regarde !== "boite"}
          faire={() => poser({ boite: rang, place })}
        />
      </nav>
      {boite && (
        <>
          <Fiche pokemon={glisse ?? montre} etat={etat} />
          <Rangement
            lieu="banque"
            boites={boites}
            rang={rang}
            changer={setRang}
            etat={{
              choisie: regarde === "boite" ? place : null,
              tenue: partie?.boite === rang ? partie.place : null,
            }}
            gestes={{
              choisir: (numero) => {
                setPlace(numero);
                setRegarde("boite");
              },
              agir: (numero) => poser({ boite: rang, place: numero }),
              survoler: setSurvolee,
              saisir: (numero, evenement) => {
                if (libre)
                  saisir(evenement, boite.places[numero]!, () => setTiree({ boite: rang, place: numero }));
              },
            }}
          />
        </>
      )}
      <div
        className={["etagere", "table-e", glisse && "tend", cible === "table" && "visee"]
          .filter(Boolean)
          .join(" ")}
        data-cible="table"
      >
        <Offre
          nom={pseudo}
          pokemon={sien}
          valide={echange.ilValide}
          vu={regarde === "sien"}
          voir={() => setRegarde("sien")}
        />
        <Icone nom="echanger" />
        <Offre
          nom={t("Toi")}
          pokemon={mien}
          valide={jeValide}
          vu={regarde === "mien"}
          voir={() => setRegarde("mien")}
        />
        <Boutons echange={echange} pseudo={pseudo} />
      </div>
      {main}
      {toutes && (
        <ToutesLesBoites
          boites={boites}
          rang={rang}
          choisir={(numero) => {
            setRang(numero);
            setToutes(false);
          }}
          fermer={() => setToutes(false)}
        />
      )}
      <Fin echange={echange} pseudo={pseudo} />
    </section>
  );
}

function Offre({
  nom,
  pokemon,
  valide,
  vu,
  voir,
}: {
  nom: string;
  pokemon: Pokemon | null;
  valide: boolean;
  vu: boolean;
  voir: () => void;
}) {
  return (
    <div className={`offre ${typeDe(pokemon)}${valide ? " valide" : ""}`}>
      <button disabled={!pokemon} aria-current={vu} aria-label={pokemon?.nom ?? nom} onClick={voir}>
        {pokemon && <Dessin pokemon={pokemon} />}
        {pokemon?.shiny && !pokemon.oeuf && <i className="shiny" />}
      </button>
      <div>
        <strong>{nom}</strong>
        <span>{valide ? t("Validé") : pokemon ? appeler(pokemon) : t("Choisit")}</span>
      </div>
    </div>
  );
}

function Boutons({ echange, pseudo }: { echange: EtatEchange; pseudo: string }) {
  const { mien, sien, jeValide, etape } = echange;
  const enCours = echangeEnCours();
  return (
    <div className="boutons-e">
      <button
        className="fort"
        data-start={t("Valider l'échange")}
        disabled={!mien || !sien || jeValide || etape !== "choix"}
        onClick={() => enCours?.valider()}
      >
        {t("Valider")}
      </button>
      {mien && (
        <button disabled={etape !== "choix"} onClick={() => enCours?.retirer()}>
          {t("Reprendre")}
        </button>
      )}
      <button data-retour disabled={etape === "envoi"} onClick={quitterEchange}>
        {t("Quitter")}
      </button>
      <p role="status">
        {etape === "envoi" ? t("Échange en cours") : jeValide ? t`En attente de ${pseudo}` : ""}
      </p>
    </div>
  );
}
