// Ce qu'un thème CSS peut faire vivre derrière l'accueil : « --pokemon: 179 180-brillant » et « --feux: 1 ».
import { useEffect, useRef, useState } from "react";
import { lancerFeux } from "./feux";
import { lancerTroupeau } from "./troupeau";

const MAXIMUM = 6;
const DEMANDE = /^\d{1,4}(-brillant)?$/;

function lireTheme() {
  const style = getComputedStyle(document.documentElement);
  const demandes = style.getPropertyValue("--pokemon").trim().split(/\s+/);
  return {
    pokemon: demandes.filter((demande) => DEMANDE.test(demande)).slice(0, MAXIMUM),
    feux: style.getPropertyValue("--feux").trim() === "1",
  };
}

/** « habits » change quand les feuilles de style viennent d'être posées : les variables sont à relire. */
export function Ambiance({ habits }: { habits: number }) {
  const [{ pokemon, feux }, setTheme] = useState(lireTheme);
  const sol = useRef<HTMLDivElement>(null);
  const ciel = useRef<HTMLCanvasElement>(null);
  const liste = pokemon.join(" ");
  useEffect(() => setTheme(lireTheme()), [habits]);
  useEffect(() => (liste ? lancerTroupeau(sol.current!, liste.split(" ")) : undefined), [liste]);
  useEffect(() => (feux ? lancerFeux(ciel.current!) : undefined), [feux]);
  return (
    <div className="ambiance" aria-hidden="true">
      {feux && <canvas ref={ciel} className="feux" />}
      <div ref={sol} className="troupeau" />
    </div>
  );
}
