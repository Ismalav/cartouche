// Une seule navigation pour le clavier, la manette et la souris : on déplace le focus vers l'élément le
// plus proche dans la direction voulue.
import { son } from "./sons";
import {
  boutonsMenu,
  marqueManette,
  masque3ds,
  masqueDs,
  nomManette,
  type Marque,
  type Touches,
} from "../electron/lib/touches.cjs";
import { t } from "../electron/lib/langue.cjs";
import type { ManetteLue } from "./pont";
type Sens = "haut" | "bas" | "gauche" | "droite";

const couche = (): ParentNode =>
  document.querySelector("dialog[open]") ??
  document.querySelector("[data-couche]") ??
  document.querySelector("main") ??
  document;

const cibles = () =>
  [
    ...couche().querySelectorAll<HTMLElement>(
      "button:not(:disabled), input, select, textarea, [data-parcours]",
    ),
  ].filter((e) => e.getClientRects().length > 0 && !e.closest("[inert], [data-hors-parcours]"));

export function premier() {
  const l = cibles();
  (couche().querySelector<HTMLElement>("[data-premier]:not(:disabled)") ?? l[0])?.focus();
}

export function bouger(sens: Sens) {
  const actif = document.activeElement as HTMLElement | null;
  const toutes = cibles();
  if (!actif || !toutes.includes(actif)) return premier();
  if (
    actif instanceof HTMLInputElement &&
    actif.type === "range" &&
    (sens === "gauche" || sens === "droite")
  ) {
    sens === "droite" ? actif.stepUp() : actif.stepDown();
    actif.dispatchEvent(new Event("input", { bubbles: true }));
    return son("bouge");
  }
  const cadre = actif.getBoundingClientRect();
  const x = cadre.x + cadre.width / 2;
  const y = cadre.y + cadre.height / 2;
  const horizontal = sens === "gauche" || sens === "droite";
  let mieux: HTMLElement | null = null;
  let note = Infinity;
  for (const cible of toutes) {
    if (cible === actif) continue;
    const autre = cible.getBoundingClientRect();
    const dx = autre.x + autre.width / 2 - x;
    const dy = autre.y + autre.height / 2 - y;
    const devant =
      sens === "droite"
        ? autre.left - cadre.right
        : sens === "gauche"
          ? cadre.left - autre.right
          : sens === "bas"
            ? autre.top - cadre.bottom
            : cadre.top - autre.bottom;
    if (devant < -4 || (horizontal ? (sens === "droite" ? dx : -dx) : sens === "bas" ? dy : -dy) <= 0)
      continue;
    // Écart hors de l'axe : nul si les deux éléments se recouvrent sur l'autre axe.
    const ecart = horizontal
      ? Math.max(0, autre.top - cadre.bottom, cadre.top - autre.bottom)
      : Math.max(0, autre.left - cadre.right, cadre.left - autre.right);
    if (horizontal && ecart > 30) continue;
    const score = Math.max(0, devant) + ecart * 3 + (horizontal ? Math.abs(dy) * 0.4 : Math.abs(dx) * 0.15);
    if (score < note) {
      note = score;
      mieux = cible;
    }
  }
  if (mieux) {
    mieux.focus({ preventScroll: true });
    mieux.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
    son("bouge");
  } else actif.dispatchEvent(new CustomEvent("bord", { bubbles: true, detail: sens }));
}

/** Le premier bouton visible de l'écran affiché qui porte cette marque. */
const marquee = (nom: string) =>
  [...couche().querySelectorAll<HTMLElement>(`[data-${nom}]:not(:disabled)`)].find(
    (e) => e.getClientRects().length > 0 && !e.closest("[inert]"),
  );

/** Choisit le bouton d'à côté dans un groupe où un seul est choisi. */
function tournerGroupe(groupe: HTMLElement, pas: 1 | -1) {
  const boutons = [...groupe.querySelectorAll<HTMLElement>("button:not(:disabled)")];
  const ici = boutons.findIndex((b) => b.ariaCurrent === "true" || b.ariaChecked === "true");
  const bouton = boutons[(ici + pas + boutons.length) % boutons.length];
  if (groupe.contains(document.activeElement)) bouton.focus();
  bouton.click();
}

/** Second groupe d'un écran, marqué « data-onglets » : aux gâchettes. */
function tournerOnglets(pas: 1 | -1) {
  const groupe = marquee("onglets");
  if (groupe) tournerGroupe(groupe, pas);
}

/** Page d'à côté : l'onglet suivant du groupe marqué « data-pages », sinon la rubrique suivante. */
function tourner(pas: 1 | -1) {
  const groupe = marquee("pages");
  if (groupe) return tournerGroupe(groupe, pas);
  const titres = rubriques();
  const actif = document.activeElement;
  const avant = (e: Element, f: Element) =>
    !!(e.compareDocumentPosition(f) & Node.DOCUMENT_POSITION_FOLLOWING);
  const ici = actif ? titres.filter((h) => avant(h, actif)).length - 1 : -1;
  const toutes = cibles();
  const rang = Math.max(-1, Math.min(titres.length - 1, ici + pas));
  const but = rang < 0 ? toutes[0] : toutes.find((e) => avant(titres[rang], e));
  if (!but) return;
  but.focus({ preventScroll: true });
  (rang < 0 ? document.querySelector("h1") : titres[rang])?.scrollIntoView({
    block: "start",
    behavior: "smooth",
  });
  son("bouge");
}

const rubriques = () => (marquee("rubriques") ? [...couche().querySelectorAll("h2")] : []);

/**
 * Une ligne de la barre du bas. « boutons » : à la manette ; « touches » : au clavier, d'après leur
 * place.
 */
export type Aide = { boutons: number[]; touches: string[]; texte: string; faire: () => void };

const PRESQUE_ENSEMBLE = 150;
const PRECEDENT = "KeyQ";
const SUIVANT = "KeyE";
const PLUS = "KeyR";
const DEPART = "KeyF";
const ONGLET_PRECEDENT = "KeyZ";
const ONGLET_SUIVANT = "KeyX";
const CRI = "KeyC";

/** Ce que les touches font sur l'écran affiché. */
export function aides(): Aide[] {
  if (!cibles().length || document.querySelector(".attente-touche")) return [];
  const { valider: boutonValider, retour: boutonRetour } = boutonsMenu(marque);
  const pages = marquee("pages")?.dataset.pages ?? (rubriques().length > 1 ? t("Rubrique") : "");
  const onglets = marquee("onglets")?.dataset.onglets;
  const cri = marquee("cri");
  const y = marquee("y");
  const depart = marquee("start");
  const aides: (Aide | false)[] = [
    !!pages && {
      boutons: [4, 5],
      touches: [PRECEDENT, SUIVANT],
      texte: pages,
      faire: () => tourner(1),
    },
    !!onglets && {
      boutons: [6, 7],
      touches: [ONGLET_PRECEDENT, ONGLET_SUIVANT],
      texte: onglets,
      faire: () => tournerOnglets(1),
    },
    !!cri && { boutons: [11], touches: [CRI], texte: cri.dataset.cri!, faire: () => cri.click() },
    !!y && { boutons: [3], touches: [PLUS], texte: y.dataset.y!, faire: () => y.click() },
    !!depart && {
      boutons: [9],
      touches: [DEPART],
      texte: depart.dataset.start!,
      faire: () => depart.click(),
    },
    { boutons: [2], touches: ["F3"], texte: t("Son"), faire: () => sonner() },
    { boutons: [boutonValider], touches: ["Enter"], texte: t("Valider"), faire: valider },
    !!couche().querySelector("[data-retour]") && {
      boutons: [boutonRetour],
      touches: ["Escape"],
      texte: t("Retour"),
      faire: retour,
    },
  ];
  return aides.filter((x) => !!x);
}

let sonner = () => {};

let clavier: Map<string, string> | null = null;
(navigator as any).keyboard?.getLayoutMap?.().then((m: Map<string, string>) => {
  clavier = m;
});
/** Le nom écrit sur la touche : KeyQ est un A sur un clavier français. */
export const nomTouche = (code: string) =>
  code === "Enter"
    ? t("Entrée")
    : code === "Escape"
      ? t("Échap")
      : (clavier?.get(code)?.toUpperCase() ?? code.replace("Key", ""));

export function retour() {
  const b = [...couche().querySelectorAll<HTMLElement>("[data-retour]")].pop();
  if (b) b.click();
}

const valider = () => {
  const a = document.activeElement as HTMLElement | null;
  if (a && cibles().includes(a)) a.click();
  else premier();
};

const TOUCHES: Record<string, () => void> = {
  ArrowUp: () => bouger("haut"),
  ArrowDown: () => bouger("bas"),
  ArrowLeft: () => bouger("gauche"),
  ArrowRight: () => bouger("droite"),
  Escape: retour,
};

let attend: ((n: number) => void) | null = null;
let presente = false;
export const manettePresente = () => presente;
let marque: Marque = "xbox";
/** Nom d'un bouton tel qu'il est écrit sur la manette branchée. */
export const nomBouton = (n: number) => t(nomManette(n, marque));

/** Le prochain bouton de manette va à cette fonction, et à rien d'autre. Renvoie de quoi arrêter. */
export function attendreBouton(f: (n: number) => void) {
  attend = f;
  return () => {
    attend = null;
  };
}

/** « enJeu » : le menu ne réagit plus, seules les combinaisons Select + bouton sont lues. */
export function brancherNavigation(options: {
  enJeu: () => boolean;
  /** Les touches réglées et la console, quand c'est à la page de transmettre la manette au jeu. */
  relais: () => { touches: Touches; ds: boolean } | null;
  tenir: (masque: number) => void;
  /** Bouton à tenir avec Select, par action. */
  combinaisons: () => Record<string, number | null>;
  raccourci: (n: string) => void;
  surManette: (nom: string | null) => void;
  /** La manette vient de servir pour la première fois, ou elle est partie. */
  servie: (oui: boolean) => void;
  surEntree: (genre: "clavier" | "manette" | "souris") => void;
  basculerSon: () => void;
  couperThemes: () => void;
}) {
  sonner = options.basculerSon;
  addEventListener("keydown", (evenement) => {
    options.surEntree("clavier");
    if (evenement.key === "F3") {
      evenement.preventDefault();
      return options.basculerSon();
    }
    if (evenement.ctrlKey && evenement.shiftKey && evenement.code === "KeyT") {
      evenement.preventDefault();
      return options.couperThemes();
    }
    if (evenement.target instanceof HTMLTextAreaElement && evenement.key !== "Escape") return;
    if (
      evenement.key === "Enter" &&
      evenement.target instanceof HTMLInputElement &&
      evenement.target.type !== "text"
    )
      return;
    const saisie = evenement.target instanceof HTMLInputElement && evenement.target.type === "text";
    if (
      evenement.target instanceof HTMLSelectElement ||
      (saisie && (evenement.key === "ArrowLeft" || evenement.key === "ArrowRight"))
    )
      return;
    if (TOUCHES[evenement.key]) {
      evenement.preventDefault();
      TOUCHES[evenement.key]();
      return;
    }
    if (saisie || evenement.repeat || evenement.ctrlKey || evenement.altKey || evenement.metaKey) return;
    if (evenement.code === PRECEDENT) tourner(-1);
    if (evenement.code === SUIVANT) tourner(1);
    if (evenement.code === ONGLET_PRECEDENT) tournerOnglets(-1);
    if (evenement.code === ONGLET_SUIVANT) tournerOnglets(1);
    if (evenement.code === CRI) marquee("cri")?.click();
    if (evenement.code === PLUS) marquee("y")?.click();
    if (evenement.code === DEPART) marquee("start")?.click();
  });
  addEventListener("pointermove", () => options.surEntree("souris"));
  // Boutons de la disposition « standard » du navigateur : 0 bas, 1 droite, 2 gauche, 3 haut, 8 Select,
  // 9 Start.
  let avant: boolean[] = [];
  /** L'heure du dernier appui de chaque bouton : le doigt arrive souvent juste avant celui de Select. */
  const appuyeA: number[] = [];
  let repete = 0;
  let sensVu = "";
  let present: string | null = null;
  let tenus = 0;
  let combine = false;
  let relache = 0;
  /**
   * Pour la DS, et une 3DS lancée au clavier, c'est la page qui transmet la manette. Select sert aux
   * raccourcis : il ne part vers le jeu que relâché seul.
   */
  const tenir = (boutons: boolean[], axes: readonly number[]) => {
    const relais = options.enJeu() ? options.relais() : null;
    const masque = relais?.ds ? masqueDs : masque3ds;
    const t = performance.now();
    let appuis = 0;
    if (relais) {
      if (boutons[8]) {
        if (!avant[8]) combine = false;
        if (boutons.some((x, i) => x && i !== 8)) combine = true;
      } else {
        if (avant[8] && !combine) relache = t + 110;
        appuis =
          masque(boutons, axes, relais.touches) |
          (t < relache
            ? masque(
                boutons.map((_, i) => i === 8),
                [],
                relais.touches,
              )
            : 0);
      }
    }
    if (appuis !== tenus) {
      tenus = appuis;
      options.tenir(appuis);
    }
  };
  const lues: Record<"xbox" | "autre", ManetteLue | null> = { xbox: null, autre: null };
  let utilisee = false;
  /**
   * Les manettes Xbox viennent de Windows, les autres de SDL. Le navigateur ne sert que si SDL n'en voit
   * aucune. S'il y en a plusieurs, celle qui sert l'emporte.
   */
  const choisir = () => {
    const { xbox, autre } = lues;
    const duNavigateur = navigator
      .getGamepads()
      .filter((x) => x?.connected && x.mapping === "standard" && !(xbox && /xinput/i.test(x.id)))
      .map((x) => ({ id: x!.id, boutons: x!.buttons.map((y) => y.pressed), axes: x!.axes }));
    const toutes = [
      ...(xbox ? [{ id: "Xbox", ...xbox }] : []),
      ...(autre ? [{ id: "Manette", ...autre }] : duNavigateur),
    ];
    return (
      toutes.find((x) => x.boutons.includes(true)) ??
      toutes.find((x) => x.id === present) ??
      toutes[0] ??
      null
    );
  };
  const lire = () => {
    const manette = choisir();
    if ((manette?.id ?? null) !== present) {
      present = manette?.id ?? null;
      presente = !!manette;
      if (manette) marque = marqueManette(manette.id);
      else if (utilisee) options.servie((utilisee = false));
      options.surManette(present);
    }
    if (!manette) {
      if (tenus) {
        tenus = 0;
        options.tenir(0);
      }
      avant = [];
      return;
    }
    const boutons = manette.boutons;
    if (!utilisee && (boutons.includes(true) || manette.axes.some((v) => Math.abs(v) > 0.5)))
      options.servie((utilisee = true));
    const neuf = (i: number) => boutons[i] && !avant[i];
    const t = performance.now();
    if (boutons.some((x, i) => x && !avant[i])) options.surEntree("manette");
    boutons.forEach((_, i) => {
      if (neuf(i)) appuyeA[i] = t;
    });
    tenir(boutons, manette.axes);
    if (attend) {
      const bouton = boutons.findIndex((_, i) => neuf(i));
      avant = boutons;
      if (bouton >= 0) attend(bouton);
      return;
    }
    if (options.enJeu()) {
      if (boutons[8])
        for (const [n, i] of Object.entries(options.combinaisons()))
          if (i !== null && (neuf(i) || (neuf(8) && boutons[i] && t - appuyeA[i] < PRESQUE_ENSEMBLE)))
            options.raccourci(n);
    } else if (document.hasFocus()) {
      const [x, y] = manette.axes;
      const sens =
        boutons[12] || y < -0.55
          ? "haut"
          : boutons[13] || y > 0.55
            ? "bas"
            : boutons[14] || x < -0.55
              ? "gauche"
              : boutons[15] || x > 0.55
                ? "droite"
                : "";
      if (sens && (sens !== sensVu || t > repete)) {
        repete = t + (sens !== sensVu ? 380 : 110);
        options.surEntree("manette");
        bouger(sens as Sens);
      }
      sensVu = sens;
      const menu = boutonsMenu(marque);
      if (neuf(menu.valider)) valider();
      if (neuf(menu.retour)) retour();
      if (neuf(2)) options.basculerSon();
      if (neuf(3)) marquee("y")?.click();
      if (neuf(4)) tourner(-1);
      if (neuf(5)) tourner(1);
      if (neuf(6)) tournerOnglets(-1);
      if (neuf(7)) tournerOnglets(1);
      if (neuf(11)) marquee("cri")?.click();
      if (neuf(9)) marquee("start")?.click();
    }
    avant = boutons;
  };
  // Sans manette, un regard par seconde suffit. Avec, on lit vite seulement quand quelqu'un peut s'en
  // servir.
  const boucle = () => {
    lire();
    setTimeout(
      boucle,
      !presente ? 1000 : options.enJeu() ? (options.relais() ? 8 : 16) : document.hasFocus() ? 16 : 500,
    );
  };
  addEventListener("gamepadconnected", lire);
  window.cartouche.surManette((genre, lue) => {
    lues[genre] = lue;
    // Lue à chaque changement : un appui bref ne tombe pas entre deux regards de la boucle.
    lire();
  });
  boucle();
}
