// La barre du bas : les touches qui servent sur l'écran affiché, et seulement celles-là. Elle se lit
// dans la page, jamais dans une liste à part.
import { useEffect, useRef, useState } from "react";
import { aides, nomBouton, nomTouche, type Aide } from "./navigation";
import type { Entree } from "./pont";

const SUIVIS = [
  "open",
  "disabled",
  "inert",
  "data-y",
  "data-start",
  "data-pages",
  "data-onglets",
  "data-cri",
  "data-retour",
  "data-couche",
];

const pareil = (a: Aide[], b: Aide[]) =>
  a.length === b.length && a.every((x, i) => x.texte === b[i].texte && x.boutons[0] === b[i].boutons[0]);

export function Barre({ entree, langue }: { entree: Entree; langue: string }) {
  const barre = useRef<HTMLElement>(null);
  const [liste, setListe] = useState<Aide[]>([]);
  useEffect(() => {
    let demande = 0;
    let dessus: Element | null = null;
    const relire = () => {
      demande = 0;
      const n = aides();
      setListe((l) => (pareil(l, n) ? l : n));
      // Une boîte de dialogue s'ouvre par-dessus tout : on repasse devant elle.
      const boite = [...document.querySelectorAll("dialog[open]")].pop() ?? null;
      if (boite !== dessus) {
        dessus = boite;
        barre.current?.hidePopover();
        barre.current?.showPopover();
      }
    };
    const bientot = () => {
      demande ||= requestAnimationFrame(relire);
    };
    barre.current?.showPopover();
    relire();
    const observateur = new MutationObserver(bientot);
    observateur.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: SUIVIS,
    });
    return () => {
      observateur.disconnect();
      cancelAnimationFrame(demande);
    };
  }, [langue]);
  const manette = entree === "manette";
  return (
    <footer ref={barre} popover="manual" className={manette ? "manette" : undefined}>
      {liste
        .filter((a) => !manette || a.boutons.length)
        .map((aide) => (
          <span key={aide.touches[0]} onClick={() => aide.faire()}>
            {(manette ? aide.boutons.map(nomBouton) : aide.touches.map(nomTouche)).map((k) => (
              <kbd key={k}>{k}</kbd>
            ))}
            {aide.texte}
          </span>
        ))}
    </footer>
  );
}
