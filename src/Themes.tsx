// Les thèmes CSS du joueur : les poser sur la page, les écrire, les importer.
import { useEffect, useRef, useState } from "react";
import { t } from "../electron/lib/langue.cjs";
import { agir, type Etat, type Question, type ThemeCss } from "./pont";

const PAUSE_DE_FRAPPE = 400;
const EXEMPLE = "nouvel-an.css";
/** Les couleurs d'un thème, dans l'ordre où le modèle les présente. */
const VARIABLES: [string, string][] = [
  ["fond", "Le fond"],
  ["plan", "Les boutons et les panneaux"],
  ["texte", "Le texte"],
  ["doux", "Le texte discret"],
  ["accent", "La couleur principale"],
  ["encre", "Le texte posé sur la couleur principale"],
  ["trait", "Les traits et les bords"],
  ["police", "La police"],
];

/** « v » change avec le fichier : la page le relit. */
export const adressesDesThemes = (etat: Etat | null) =>
  (etat?.reglages.themesCss ?? []).flatMap((fichier) => {
    const theme = etat!.themes.find((x) => x.fichier === fichier);
    return theme ? [`etat://theme/${encodeURIComponent(fichier)}?v=${theme.version}`] : [];
  });

/** L'ancienne version d'un thème reste jusqu'à l'arrivée de la nouvelle, pour que l'écran ne clignote pas. */
export function habiller(adresses: string[], fini: () => void) {
  const anciennes = [...document.head.querySelectorAll<HTMLLinkElement>("link[data-theme-css]")];
  const nouvelles = adresses.map((adresse) => {
    const feuille = document.createElement("link");
    feuille.rel = "stylesheet";
    feuille.dataset.themeCss = "";
    feuille.href = adresse;
    return feuille;
  });
  const arrivees = nouvelles.map(
    (feuille) =>
      new Promise((fini) => {
        feuille.onload = fini;
        feuille.onerror = fini;
      }),
  );
  document.head.append(...nouvelles);
  Promise.all(arrivees).then(() => {
    anciennes.forEach((feuille) => feuille.remove());
    fini();
  });
}

/** Un départ qui marche : les couleurs affichées en ce moment, prêtes à être changées. */
function modele() {
  const style = getComputedStyle(document.documentElement);
  const lignes = VARIABLES.map(
    ([nom, role]) => `  --${nom}: ${style.getPropertyValue(`--${nom}`).trim()}; /* ${t(role)} */`,
  );
  return `/**
 * @name ${t("Mon thème")}
 * @author 
 */

:root {
${lignes.join("\n")}
}

/* ${t("Une image rangée dans le dossier des thèmes :")}
body { background: url("image.png") center / cover fixed; } */
`;
}

function Editeur({ theme, fermer }: { theme: ThemeCss; fermer: () => void }) {
  const [css, setCss] = useState<string | null>(null);
  const attente = useRef<{ minuteur: number; css: string } | null>(null);
  const garder = () => {
    if (!attente.current) return;
    clearTimeout(attente.current.minuteur);
    agir("ecrireTheme", theme.fichier, attente.current.css);
    attente.current = null;
  };
  useEffect(() => {
    agir("lireTheme", theme.fichier).then((lu) => setCss(typeof lu === "string" ? lu : ""));
    return garder;
  }, [theme.fichier]);
  const ecrire = (texte: string) => {
    setCss(texte);
    if (attente.current) clearTimeout(attente.current.minuteur);
    attente.current = { css: texte, minuteur: window.setTimeout(garder, PAUSE_DE_FRAPPE) };
  };
  return (
    <section className="page">
      <h1>{theme.nom}</h1>
      <p className="consigne">
        {t("Le résultat se voit tout de suite. Ctrl + Maj + T coupe tous les thèmes.")}
      </p>
      {css !== null && (
        <textarea
          className="code"
          data-premier
          aria-label={t("Code CSS")}
          value={css}
          spellCheck={false}
          onChange={(evenement) => ecrire(evenement.target.value)}
        />
      )}
      <div className="barre">
        <button data-retour onClick={fermer}>
          {t("Retour")}
        </button>
      </div>
    </section>
  );
}

export function PageThemes({
  etat,
  fermer,
  demander,
}: {
  etat: Etat;
  fermer: () => void;
  demander: (question: Question) => void;
}) {
  const [ouvert, setOuvert] = useState<string | null>(null);
  const theme = etat.themes.find((x) => x.fichier === ouvert);
  if (theme) return <Editeur theme={theme} fermer={() => setOuvert(null)} />;
  const creer = async () => {
    const fichier = await agir("creerTheme", modele());
    if (typeof fichier === "string") setOuvert(fichier);
  };
  const supprimer = ({ fichier, nom }: ThemeCss) =>
    demander({
      titre: t`Supprimer ${nom} ?`,
      texte: t("Le fichier part à la corbeille."),
      oui: t("Supprimer"),
      faire: () => agir("supprimerTheme", fichier),
    });
  return (
    <section className="page">
      <h1>{t("Thèmes CSS")}</h1>
      <p className="consigne">{t("Ctrl + Maj + T coupe tous les thèmes, puis les remet.")}</p>
      {etat.themes.map((unTheme) => (
        <div className="ligne" key={unTheme.fichier}>
          <div>
            <strong>{unTheme.nom}</strong>
            {unTheme.auteur && <p>{t`Par ${unTheme.auteur}`}</p>}
          </div>
          <div className="segments">
            <button
              role="switch"
              aria-checked={unTheme.actif}
              onClick={() => agir("allumerTheme", unTheme.fichier, !unTheme.actif)}
            >
              {unTheme.actif ? t("Activé") : t("Désactivé")}
            </button>
            <button onClick={() => setOuvert(unTheme.fichier)}>{t("Modifier")}</button>
            <button onClick={() => supprimer(unTheme)}>{t("Supprimer")}</button>
          </div>
        </div>
      ))}
      <div className="barre">
        <button data-retour onClick={fermer}>
          {t("Retour")}
        </button>
        <button data-premier onClick={creer}>
          {t("Nouveau thème")}
        </button>
        {!etat.themes.some(({ fichier }) => fichier === EXEMPLE) && (
          <button onClick={() => agir("ajouterExemple")}>{t("Ajouter le thème du Nouvel An")}</button>
        )}
        <button onClick={() => agir("importerTheme")}>{t("Importer un thème")}</button>
        <button onClick={() => agir("ouvrirDossierThemes")}>{t("Ouvrir le dossier")}</button>
      </div>
    </section>
  );
}
