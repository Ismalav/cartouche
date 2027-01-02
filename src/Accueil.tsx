import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { agir, duree, nomPrereglage, pluriel, type Etat, type Jeu, type Vue } from "./pont";
import { t } from "../electron/lib/langue.cjs";
import { adresseLogo, court, Vignette } from "./Vignette";
import { jeuxDe } from "./Dossier";
import { Icone } from "./icones";
import { son } from "./sons";

export function Accueil({
  etat,
  jeu,
  setCle,
  aller,
  choisir,
}: {
  etat: Etat;
  jeu: Jeu;
  setCle: (c: string) => void;
  aller: (v: Vue) => void;
  choisir: () => void;
}) {
  const runs = etat.runs.filter((r) => r.jeu === jeu.cle);
  const jouables = runs.filter((x) => !x.allegee);
  const derniere = [...jouables].sort((a, b) => (b.jouee ?? 0) - (a.jouee ?? 0))[0];
  const tentatives = Math.max(0, ...runs.map((x) => (x.options ? (x.numero ?? 0) : 0)));
  const actions: [string, string, boolean, () => void][] = [
    ["continuer", t("Continuer"), !!derniere, () => agir("jouer", derniere.id)],
    ["nouvelle", t("Nouvelle partie"), true, () => aller("nouvelle")],
    ["sauvegardes", t("Sauvegardes"), true, () => aller("sauvegardes")],
    ["banque", t("Banque"), true, () => aller("banque")],
    ["enligne", t("En ligne"), true, () => aller("enligne")],
    ...(etat.reglages.succes === "non" || jeu.libre
      ? []
      : [["succes", t("Succès"), true, () => aller("succes")] as [string, string, boolean, () => void]]),
    ["options", t("Options"), true, () => aller("options")],
  ];
  const premierActif = actions.findIndex((a) => a[2]);
  return (
    <section className="accueil">
      <div className="titre" key={jeu.cle}>
        <h1 className={jeu.logo ? "avec-logo" : undefined}>
          {jeu.logo && <img alt="" src={adresseLogo(jeu)} />}
          <span>{court(jeu)}</span>
        </h1>
        <p>
          {derniere
            ? t`${derniere.options ? `${derniere.nom}, ${nomPrereglage(derniere)}` : derniere.nom}, ${duree(derniere.temps)} de jeu, ${pluriel(derniere.morts, "mort")}`
            : t("Aucune partie pour le moment")}
        </p>
        {tentatives > 1 && <p>{t`${tentatives} tentatives sur ce jeu`}</p>}
      </div>
      <div className="tuiles">
        <Tuiles etat={etat} jeu={jeu} setCle={setCle} />
        <button className="tuile ajout" onClick={choisir}>
          <Icone nom="nouvelle" />
          <span>{t("Ajouter des jeux")}</span>
        </button>
      </div>
      <div className="actions">
        {actions.map(([id, nom, actif, faire], i) => (
          <button
            key={id}
            className={"action a-" + id}
            disabled={!actif}
            data-premier={i === premierActif ? "" : undefined}
            data-y={id === "options" ? nom : undefined}
            data-start={id === "continuer" ? nom : undefined}
            onClick={faire}
          >
            <i>
              <Icone nom={id} />
            </i>
            <span>{nom}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/** Les jeux, à déplacer à la souris. La tuile tirée suit le curseur, les autres lui font de la place. */
function Tuiles({ etat, jeu, setCle }: { etat: Etat; jeu: Jeu; setCle: (c: string) => void }) {
  const siens = jeuxDe(etat, jeu.console);
  const cles = siens.map((j) => j.cle).join();
  const [ordre, setOrdre] = useState<string[] | null>(null);
  const prise = useRef<{ cle: string; el: HTMLElement; x: number; tire: boolean; dx: number } | null>(null);
  const tiree = useRef(false);
  useEffect(() => setOrdre(null), [cles]);
  const liste = ordre ? ordre.flatMap((c) => siens.find((j) => j.cle === c) ?? []) : siens;

  /** Place sans le déplacement en cours, dans la fenêtre. */
  const gauche = (el: HTMLElement) =>
    el.getBoundingClientRect().left - (el === prise.current?.el ? prise.current.dx : 0);
  const suivre = (x: number) => {
    const tuile = prise.current!;
    tuile.dx = 0;
    tuile.el.style.transform = "";
    tuile.dx = x - tuile.x - gauche(tuile.el);
    tuile.el.style.transform = `translateX(${tuile.dx}px)`;
  };
  const curseur = useRef(0);
  useLayoutEffect(() => {
    if (prise.current?.tire) suivre(curseur.current);
  }, [ordre]);

  const bouger = (evenement: React.PointerEvent) => {
    const tuile = prise.current;
    if (!tuile) return;
    curseur.current = evenement.clientX;
    if (!tuile.tire) {
      if (Math.abs(evenement.clientX - tuile.x - gauche(tuile.el)) < 6) return;
      tuile.tire = true;
      tuile.el.setPointerCapture(evenement.pointerId);
      tuile.el.classList.add("tiree");
    }
    suivre(evenement.clientX);
    const milieu = gauche(tuile.el) + tuile.dx + tuile.el.offsetWidth / 2;
    const autres = [...tuile.el.parentElement!.querySelectorAll<HTMLElement>("[data-cle]")].filter(
      (x) => x !== tuile.el,
    );
    const rang = autres.filter((x) => gauche(x) + x.offsetWidth / 2 < milieu).length;
    const nouveau = autres.map((x) => x.dataset.cle!);
    nouveau.splice(rang, 0, tuile.cle);
    if (nouveau.join() !== liste.map((j) => j.cle).join()) setOrdre(nouveau);
  };
  const lacher = (garder: boolean) => {
    const tuile = prise.current;
    prise.current = null;
    if (!tuile?.tire) return;
    tiree.current = true;
    tuile.el.classList.remove("tiree");
    tuile.el.style.transform = "";
    if (!garder) setOrdre(null);
    else if (ordre && ordre.join() !== cles) agir("ranger", ordre);
  };
  return liste.map((unJeu) => (
    <button
      key={unJeu.cle}
      data-cle={unJeu.cle}
      className="tuile"
      aria-current={unJeu.cle === jeu.cle}
      aria-label={unJeu.nom}
      onFocus={() => setCle(unJeu.cle)}
      onPointerDown={(evenement) => {
        tiree.current = false;
        if (evenement.button) return;
        const element = evenement.currentTarget;
        prise.current = {
          cle: unJeu.cle,
          el: element,
          x: evenement.clientX - element.getBoundingClientRect().left,
          tire: false,
          dx: 0,
        };
      }}
      onPointerMove={bouger}
      onPointerUp={() => lacher(true)}
      onPointerCancel={() => lacher(false)}
      onClick={() => {
        if (tiree.current) return void (tiree.current = false);
        setCle(unJeu.cle);
        document.querySelector<HTMLElement>("[data-premier]")?.focus();
      }}
    >
      <Vignette jeu={unJeu} theme={etat.reglages.theme} />
    </button>
  ));
}

/**
 * La console virtuelle : la cartouche attend au-dessus du port pendant la préparation, puis s'insère au
 * lancement.
 */
export function Machine({ etat, jeu, theme }: { etat: Etat; jeu?: Jeu; theme: string }) {
  const session = etat.session;
  const run = session?.run ?? etat.enchaine?.run;
  const sien = etat.jeux.find((j) => j.cle === etat.runs.find((x) => x.id === run)?.jeu) ?? jeu;
  const attente = etat.enchaine?.suivante ? t("Nouvelle tentative") : t("Reprise de la partie");
  useEffect(() => {
    if (session && !session.fin) son("insere");
  }, [!!session]);
  return (
    <div className="voile" data-couche>
      <div
        className={`machine${session && !session.fin ? " insere" : ""}${etat.tache?.brasse ? " brasse" : ""}`}
        role="status"
      >
        <div className="port">
          <div className="cartouche">
            <div className="etiquette">{sien && <Vignette jeu={sien} theme={theme} />}</div>
          </div>
          <div className="fente" />
        </div>
        <h2>
          {session?.fin
            ? t("Sauvegarde et fermeture du jeu")
            : session
              ? t("Le jeu démarre")
              : (etat.tache?.texte ?? attente)}
        </h2>
        <progress max={1} value={session?.pret === false ? 1 : (etat.tache?.part ?? undefined)} />
      </div>
    </div>
  );
}
