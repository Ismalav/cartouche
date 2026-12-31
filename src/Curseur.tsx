import { useEffect, useRef, useState } from "react";

/** Le curseur suit la main tout de suite. Le réglage, lui, n'est envoyé que quand elle s'arrête. */
const PAUSE = 200;

export function Curseur({
  nom,
  valeur,
  changer,
}: {
  nom: string;
  valeur: number;
  changer: (valeur: number) => void;
}) {
  const [vu, setVu] = useState(valeur);
  const minuteur = useRef(0);
  const voulu = useRef<number | null>(null);
  const envoyer = () => {
    clearTimeout(minuteur.current);
    if (voulu.current !== null) changer(voulu.current);
    voulu.current = null;
  };
  useEffect(() => {
    if (voulu.current === null) setVu(valeur);
  }, [valeur]);
  useEffect(() => envoyer, []);
  return (
    <div className="ligne">
      <div>
        <strong>{nom}</strong>
      </div>
      <div className="niveau">
        <input
          type="range"
          aria-label={nom}
          min={0}
          max={100}
          step={5}
          value={vu}
          onChange={(evenement) => {
            voulu.current = Number(evenement.target.value);
            setVu(voulu.current);
            clearTimeout(minuteur.current);
            minuteur.current = window.setTimeout(envoyer, PAUSE);
          }}
        />
        <output>{vu} %</output>
      </div>
    </div>
  );
}
