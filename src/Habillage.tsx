import { useEffect, useRef, useState } from "react";
import { son } from "./sons";
import { animer } from "./scene";
import { region, t } from "../electron/lib/langue.cjs";
import { agir, type Etat, type Nouveaute, type Question } from "./pont";
import { Cadeau, useCadeaux } from "./Cadeau";
import { Dialogue } from "./Dossier";

const calme = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function couper(changer: () => void) {
  son("page");
  if (calme()) return changer();
  document.querySelector(".coupe")?.remove();
  const cadre = document.activeElement?.getBoundingClientRect();
  const eclat = document.createElement("div");
  eclat.className = "coupe";
  eclat.append(document.createElement("i"), document.createElement("i"));
  eclat.style.setProperty("--x", `${cadre?.width ? cadre.x + cadre.width / 2 : innerWidth / 2}px`);
  eclat.style.setProperty("--y", `${cadre?.width ? cadre.y + cadre.height / 2 : innerHeight / 2}px`);
  document.body.append(eclat);
  setTimeout(changer, 260);
  setTimeout(() => eclat.remove(), 700);
}

export function Decor({ lire }: { lire: Parameters<typeof animer>[1] }) {
  const toile = useRef<HTMLCanvasElement>(null);
  const dernier = useRef(lire);
  dernier.current = lire;
  useEffect(() => animer(toile.current!, () => dernier.current()), []);
  return <canvas ref={toile} className="decor" aria-hidden="true" />;
}

export function Horloge() {
  const lire = () => new Date().toLocaleTimeString(region(), { hour: "2-digit", minute: "2-digit" });
  const [heure, setH] = useState(lire);
  useEffect(() => {
    const m = setInterval(() => setH(lire()), 5000);
    return () => clearInterval(m);
  }, []);
  return <time>{heure}</time>;
}

export const phraseMaj = (maj: Etat["maj"]) =>
  maj.phase === "telechargement"
    ? t`Téléchargement de la version ${maj.version}, ${Math.round(maj.part * 100)} %`
    : maj.phase === "installation"
      ? t("Installation. Cartouche va se relancer.")
      : t`La version ${maj.version} est prête.`;

/** Ce que la mise à jour a changé, montré une fois au premier lancement. */
export function QuoiDeNeuf({ versions, fermer }: { versions: Nouveaute[]; fermer: () => void }) {
  const { offerts, reste, recuperer } = useCadeaux();
  return (
    <Dialogue fermer={fermer}>
      {(clore) => (
        <>
          <h2>{t("Quoi de neuf")}</h2>
          <div className="nouveautes">
            {versions.map(({ version, points }) => (
              <section key={version}>
                <h3>{t`Version ${version}`}</h3>
                {offerts
                  .filter((cadeau) => cadeau.version === version)
                  .map((cadeau) => (
                    <Cadeau key={cadeau.cle} cadeau={cadeau} recuperer={() => recuperer(cadeau.cle)} />
                  ))}
                <ul>
                  {points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
          <div className="barre">
            <button data-premier data-retour className={reste ? undefined : "fort"} onClick={clore}>
              {reste ? t("Plus tard") : t("Fermer")}
            </button>
          </div>
        </>
      )}
    </Dialogue>
  );
}

export function BandeauMaj({ etat }: { etat: Etat }) {
  const maj = etat.maj;
  const [tard, setTard] = useState<string | null>(null);
  if (!maj.version || tard === maj.version) return null;
  return (
    <div className="maj" role="status">
      <span>{phraseMaj(maj)}</span>
      {maj.phase === "repos" && (
        <>
          <button className="fort" onClick={() => agir("installerMaj")}>
            {t("Mettre à jour")}
          </button>
          <button onClick={() => setTard(maj.version)}>{t("Plus tard")}</button>
        </>
      )}
    </div>
  );
}

export function Confirmer({ question, fermer }: { question: Question; fermer: () => void }) {
  const boite = useRef<HTMLDialogElement>(null);
  const [nePlus, setNePlus] = useState(false);
  // showModal choisit le premier bouton : on remet le choix sans risque.
  useEffect(() => {
    boite.current?.showModal();
    boite.current?.querySelector<HTMLElement>("[data-retour]")?.focus();
  }, []);
  return (
    <dialog ref={boite} onClose={fermer}>
      <h2>{question.titre}</h2>
      <p>{question.texte}</p>
      {question.nePlus && (
        <label className="case">
          <input type="checkbox" checked={nePlus} onChange={(e) => setNePlus(e.target.checked)} />
          {t("Ne plus demander")}
        </label>
      )}
      <div className="barre">
        <button
          className="fort"
          onClick={() => {
            fermer();
            if (nePlus) question.nePlus?.();
            question.faire();
          }}
        >
          {question.oui}
        </button>
        <button data-retour onClick={fermer}>
          {t("Annuler")}
        </button>
      </div>
    </dialog>
  );
}
