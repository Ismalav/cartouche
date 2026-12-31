// L'échange en images : mon Pokémon crie, rentre dans sa Ball et s'envole. Les deux Ball se croisent,
// celle de l'autre tombe, s'ouvre, et le Pokémon reçu sort et crie à son tour.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { t } from "../../electron/lib/langue.cjs";
import { Dessin } from "../banque/Place";
import type { Pokemon } from "../banque/modele";
import { Vivant, type GesteVoulu } from "../modele3d/Vivant";
import { jouerCri, preparerCris, sonEchange } from "../sons";
import { Ball } from "./Ball";
import { lancerEffets, type Moment } from "./effets";

/** Chaque moment et sa durée en millisecondes. Le dernier dure jusqu'à ce que le joueur ferme. */
const DEROULE: [Moment, number][] = [
  ["adieu", 3000],
  ["rentre", 1500],
  ["envol", 1300],
  ["croise", 2500],
  ["chute", 1700],
  ["ouvre", 1050],
  ["arrive", 0],
];
/** Quand on voit la Ball qui part, et celle qui vient. */
const PART: Moment[] = ["rentre", "envol", "croise"];
const VIENT: Moment[] = ["croise", "chute", "ouvre", "arrive"];
const ATTENTE_MAX = 3000;
/** Le couvercle se soulève : voir « ouvre » dans Ball.tsx. */
const QUAND_ELLE_S_OUVRE = 550;
/** Quand la Ball touche le sol, d'après « s-tombe » dans scene.css. */
const REBONDS = [540, 1050, 1390];
/** Le temps que la lumière retombe avant la petite musique de fin. */
const APRES_LE_CRI = 1300;

const nomDe = (pokemon: Pokemon) => pokemon.surnom ?? pokemon.nom;
const typeDe = (pokemon: Pokemon) => (pokemon.oeuf ? "" : `t-${pokemon.types[0].toLowerCase()}`);
const adresseDuCri = ({ image, espece, oeuf }: Pokemon) =>
  image.jeu && !oeuf ? `etat://cri/${image.jeu}/${espece}` : null;

const sansMouvement = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function Acteur({
  pokemon,
  role,
  geste,
  quandPret,
}: {
  pokemon: Pokemon;
  role: "donne" | "recu";
  geste: GesteVoulu | null;
  quandPret: () => void;
}) {
  const { image, oeuf } = pokemon;
  const vivant = !!image.jeu && !oeuf;
  useEffect(() => {
    if (!vivant) quandPret();
  }, []);
  useEffect(() => {
    if (!vivant) geste?.ensuite?.();
  }, [geste]);
  return (
    <div className={`acteur ${role}`}>
      {vivant ? (
        <Vivant
          jeu={image.jeu!}
          nom={image.nom}
          texte={pokemon.nom}
          geste={geste}
          marge={0.2}
          quandPret={quandPret}
        />
      ) : (
        <Dessin pokemon={pokemon} />
      )}
    </div>
  );
}

/** Attend les deux Pokémon, puis enchaîne les moments. Rend aussi de quoi aller droit au dernier. */
function useDeroule() {
  const [moment, setMoment] = useState<Moment>("attente");
  const prets = useRef(0);
  const passer = () => setMoment("arrive");
  const commencer = () => setMoment((m) => (m !== "attente" ? m : sansMouvement() ? "arrive" : "adieu"));
  useEffect(() => {
    const attente = setTimeout(commencer, ATTENTE_MAX);
    return () => clearTimeout(attente);
  }, []);
  useEffect(() => {
    const rang = DEROULE.findIndex(([nom]) => nom === moment);
    const suivant = DEROULE[rang + 1];
    if (rang < 0 || !suivant) return;
    const minuteur = setTimeout(() => setMoment(suivant[0]), DEROULE[rang][1]);
    return () => clearTimeout(minuteur);
  }, [moment]);
  const quandPret = () => {
    prets.current += 1;
    if (prets.current === 2) commencer();
  };
  return { moment, passer, quandPret };
}

/** Les cris et les sons de chaque moment, et les gestes qui vont avec. */
function useJeuDesActeurs(moment: Moment, donne: Pokemon, recu: Pokemon) {
  const [gestes, setGestes] = useState<{ donne: GesteVoulu | null; recu: GesteVoulu | null }>({
    donne: null,
    recu: null,
  });
  useEffect(() => preparerCris([donne, recu].flatMap((pokemon) => adresseDuCri(pokemon) ?? [])), []);
  useEffect(() => {
    const minuteurs: ReturnType<typeof setTimeout>[] = [];
    const dans = (ms: number, faire: () => void) => minuteurs.push(setTimeout(faire, ms));
    const crier = (role: "donne" | "recu") => {
      const adresse = adresseDuCri(role === "donne" ? donne : recu);
      setGestes((avant) => ({ ...avant, [role]: { nom: "cri" } }));
      if (adresse) jouerCri(adresse);
    };
    if (moment === "adieu") dans(700, () => crier("donne"));
    if (moment === "rentre" || moment === "envol" || moment === "croise") sonEchange(moment);
    if (moment === "ouvre") dans(QUAND_ELLE_S_OUVRE, () => sonEchange("ouvre"));
    if (moment === "chute") for (const quand of REBONDS) dans(quand, () => sonEchange("rebond"));
    if (moment === "arrive") {
      const accueillir = () => {
        crier("recu");
        dans(APRES_LE_CRI, () => sonEchange("arrive"));
      };
      setGestes((avant) => ({ ...avant, recu: { nom: "sortie", ensuite: accueillir } }));
      if (recu.shiny) dans(500, () => sonEchange("shiny"));
    }
    return () => minuteurs.forEach(clearTimeout);
  }, [moment]);
  return gestes;
}

/** Ce qui s'écrit en bas, comme dans une boîte de dialogue des anciens jeux. */
function texteDe(moment: Moment, donne: Pokemon, recu: Pokemon, pseudo: string) {
  if (moment === "adieu" || moment === "rentre") return t`Au revoir, ${nomDe(donne)} !`;
  if (moment === "envol") return t`${nomDe(donne)} part chez ${pseudo}.`;
  if (moment === "croise" || moment === "chute") return t`${pseudo} t'envoie ${nomDe(recu)}.`;
  if (moment === "arrive") return t`${nomDe(recu)} arrive dans ta banque`;
  return "";
}

export function Scene({
  donne,
  recu,
  pseudo,
  fermer,
}: {
  donne: Pokemon;
  recu: Pokemon;
  pseudo: string;
  fermer: () => void;
}) {
  const boite = useRef<HTMLDialogElement>(null);
  const toile = useRef<HTMLCanvasElement>(null);
  const effets = useRef<ReturnType<typeof lancerEffets> | null>(null);
  const { moment, passer, quandPret } = useDeroule();
  const gestes = useJeuDesActeurs(moment, donne, recu);
  const pixel = document.documentElement.dataset.theme === "pixel";
  const fini = moment === "arrive";
  const enVue = moment === "chute" || moment === "ouvre" || fini ? recu : donne;

  useEffect(() => {
    boite.current?.showModal();
    effets.current = sansMouvement() ? null : lancerEffets(toile.current!, pixel);
    return () => effets.current?.arreter();
  }, []);
  useLayoutEffect(() => {
    const teinte = getComputedStyle(boite.current!).getPropertyValue("--eclat-e").trim();
    effets.current?.passerA(moment, teinte);
  }, [moment]);

  return (
    <dialog
      ref={boite}
      className={`scene-e ${typeDe(enVue)}`}
      data-moment={moment}
      onClose={fermer}
      onCancel={(evenement) => {
        if (fini) return;
        evenement.preventDefault();
        passer();
      }}
    >
      <canvas ref={toile} aria-hidden />
      <div className="plateau">
        <span className="sol" />
        <Acteur pokemon={donne} role="donne" geste={gestes.donne} quandPret={quandPret} />
        <Acteur pokemon={recu} role="recu" geste={gestes.recu} quandPret={quandPret} />
        <span className={`vol part ${typeDe(donne)}`}>
          <Ball moment={moment} pixel={pixel} visible={PART.includes(moment)} />
        </span>
        <span className={`vol vient ${typeDe(recu)}`}>
          <Ball moment={moment} pixel={pixel} visible={VIENT.includes(moment)} />
        </span>
        {fini && recu.shiny && <span className="eclats" />}
      </div>
      <span className="eclair" />
      <div className="recit" aria-live="polite">
        <p key={moment === "rentre" ? "adieu" : moment}>{texteDe(moment, donne, recu, pseudo)}</p>
        {fini && <small>{t`${nomDe(donne)} est parti chez ${pseudo}.`}</small>}
      </div>
      <button
        data-retour
        data-premier
        className="passer"
        onClick={fini ? () => boite.current?.close() : passer}
      >
        {fini ? t("Fermer") : t("Passer")}
      </button>
    </dialog>
  );
}
