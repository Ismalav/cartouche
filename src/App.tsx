import { useEffect, useRef, useState } from "react";
import {
  agir,
  type Bilan,
  type Entree,
  type Etat,
  type Message,
  type Question,
  type Reglages,
  type Vue,
} from "./pont";
import { StyleDesImages } from "./Pokemon";
import { AjouterJeux, BilanDossier, consolesDe, jeuxDe, Reconnus } from "./Dossier";
import { reglerSons, son } from "./sons";
import { premier } from "./navigation";
import { definir, t } from "../electron/lib/langue.cjs";
import { BandeauMaj, Confirmer, couper, Decor, QuoiDeNeuf } from "./Habillage";
import { fondDe } from "./Vignette";
import { Barre } from "./Barre";
import { brancherPage } from "./branchements";
import { commencerRun } from "./nouvelleRun";
import { Entete } from "./Entete";
import { Accueil, Machine } from "./Accueil";
import { NouvellePartie } from "./NouvellePartie";
import { JeuLibre } from "./JeuLibre";
import { ImporterSauvegarde, estSauvegarde } from "./ImporterSauvegarde";
import { Sauvegardes } from "./Sauvegardes";
import { Statistiques } from "./Statistiques";
import { PageSucces } from "./Succes";
import { OptionsPage } from "./Options";
import { PageCouleurs, peindre } from "./Couleurs";
import { Ambiance } from "./fond/Ambiance";
import { adressesDesThemes, habiller, PageThemes } from "./Themes";
import { PageTouches } from "./Touches";
import { Partie } from "./Partie";
import { PageBanque } from "./banque/PageBanque";
import { PageEchange } from "./enligne/PageEchange";
import { PageEnLigne } from "./enligne/PageEnLigne";
import { useEnLigne } from "./enligne/suivi";

export function App() {
  const [etat, setEtat] = useState<Etat | null>(null);
  const [vue, setVue] = useState<Vue>("accueil");
  const [cle, setCle] = useState<string>(localStorage.jeu ?? "");
  const [message, setMessage] = useState<Message | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const [survol, setSurvol] = useState(false);
  /** « fichier » : une sauvegarde déposée sur la fenêtre. */
  const [importation, setImportation] = useState<{ fichier?: string } | null>(null);
  const [arrivee, setArrivee] = useState<string | null>(null);
  /** La partie dont on veut les objets d'événement, depuis ses sauvegardes. */
  const [partieAuxObjets, setPartieAuxObjets] = useState<string | null>(null);
  useEffect(() => {
    if (vue !== "banque") setPartieAuxObjets(null);
  }, [vue]);
  const [consoleChoisie, setConsoleChoisie] = useState<string>(localStorage.console ?? "3ds");
  const [autre, setAutre] = useState("");
  const [ajout, setAjout] = useState(false);
  const [bilan, setBilan] = useState<Bilan | null>(null);
  const [entree, setEntree] = useState<Entree>("clavier");
  const courant = useRef<{ etat: Etat | null; cle: string; vue: Vue; console: string }>({
    etat: null,
    cle: "",
    vue: "accueil",
    console: "3ds",
  });
  // Une console disparaît de l'accueil quand son dernier jeu n'est plus dans le dossier.
  const lesConsoles = etat ? consolesDe(etat) : [];
  const laConsole = lesConsoles.find((c) => c.id === consoleChoisie)?.id ?? lesConsoles[0]?.id ?? "3ds";
  const siens = etat ? jeuxDe(etat, laConsole) : [];
  const jeu = siens.find((j) => j.cle === cle) ?? siens[0];
  courant.current = { etat, cle: jeu?.cle ?? "", vue, console: laConsole };
  const theme = etat?.reglages.theme ?? "nuit";
  const rattrape = useRef(false);
  useEffect(() => {
    if (etat && !etat.tache && !etat.session && !rattrape.current) {
      rattrape.current = true;
      agir("rattraperVisuels");
    }
  }, [etat]);

  const regler = <K extends keyof Reglages>(k: K, v: Reglages[K]) => agir("regler", k, v);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    reglerSons(etat?.reglages.son ?? false, theme, etat?.reglages.volume ?? 45);
  }, [theme, etat?.reglages.son, etat?.reglages.volume]);
  const couleurs = JSON.stringify(etat?.reglages.couleurs ?? {});
  useEffect(() => peindre(theme, JSON.parse(couleurs)), [theme, couleurs]);
  const feuilles = adressesDesThemes(etat).join(" ");
  const [habits, setHabits] = useState(0);
  useEffect(() => habiller(feuilles.split(" ").filter(Boolean), () => setHabits((n) => n + 1)), [feuilles]);
  useEffect(() => {
    document.documentElement.dataset.entree = entree;
  }, [entree]);
  useEffect(() => {
    if (jeu) localStorage.jeu = jeu.cle;
  }, [jeu?.cle]);
  useEffect(() => {
    brancherPage({ courant, setEtat, setMessage, setEntree });
  }, []);
  useEffect(() => {
    if (message?.genre === "erreur") son("erreur");
    if (message?.genre === "info") {
      const m = setTimeout(() => setMessage(null), 5000);
      return () => clearTimeout(m);
    }
  }, [message]);
  // Le focus suit l'écran affiché : la manette n'a jamais à le chercher.
  useEffect(() => {
    if (etat && !question) requestAnimationFrame(premier);
  }, [
    vue,
    !!etat,
    etat?.jeux.length,
    !!etat?.tache,
    etat?.session?.pret,
    !!etat?.session,
    etat?.session?.menu,
    !!question,
  ]);

  useEnLigne(etat, vue, setVue, setMessage);

  definir(etat?.langue ?? "fr");
  document.documentElement.lang = etat?.langue ?? "fr";
  const relancerAvecOpengl = async (run: string) => {
    setMessage(null);
    if (await agir("regler", "rendu", "opengl")) agir("jouer", run);
  };
  if (!etat) return <main className="attente">{message?.texte}</main>;
  const aller = (nouvelle: Vue) =>
    couper(() => {
      setVue(nouvelle);
      scrollTo(0, 0);
    });
  const accueil = () => {
    if (vue !== "accueil") aller("accueil");
  };
  const recu = (resultat: any) => {
    if (resultat?.bilan) setBilan(resultat.bilan);
    else if (resultat?.nom)
      setMessage({
        genre: "info",
        texte: resultat.versions
          ? t`${resultat.nom} est ajouté en jeu libre : il se joue tel quel. Le randomizer et la fiche demandent une de ces versions : ${resultat.versions}.`
          : resultat.libre
            ? t`${resultat.nom} est ajouté en jeu libre : il se joue tel quel, sans randomizer.`
            : resultat.intacte
              ? t`${resultat.nom} est prêt.`
              : t`${resultat.nom} est ajouté, mais cette ROM a été modifiée.`,
      });
  };
  const choisir = async () => recu(await agir("choisirRom"));
  const dossier = async () => recu(await agir("choisirDossier"));
  const deposer = async (evenement: React.DragEvent) => {
    evenement.preventDefault();
    setSurvol(false);
    const f = evenement.dataTransfer.files[0];
    if (!f) return;
    const chemin = window.cartouche.cheminDe(f);
    if (estSauvegarde(f.name)) setImportation({ fichier: chemin });
    else recu(await agir("ajouterRom", chemin));
  };
  const occupe = !!etat.tache || !!etat.session || !!etat.enchaine;

  return (
    <StyleDesImages value={etat.reglages.images}>
      <main
        data-depot={t("Dépose ta ROM ou ton dossier ici")}
        onDragOver={(e) => {
          e.preventDefault();
          setSurvol(true);
        }}
        onDragLeave={(e) => {
          if (!e.relatedTarget) setSurvol(false);
        }}
        onDrop={deposer}
        // Une image de la page n'est pas une ROM déposée.
        onDragStart={(e) => e.preventDefault()}
        className={`vue-${vue}${vue === "echange" ? " vue-banque" : ""}${survol ? " survol" : ""}`}
        onClickCapture={(e) => {
          const b = (e.target as HTMLElement).closest("button");
          if (b && !b.disabled) son(b.dataset.retour !== undefined ? "retour" : "valide");
        }}
      >
        <Decor
          lire={() => ({
            jeu: courant.current.cle,
            theme: courant.current.etat?.reglages.theme ?? "nuit",
            actif: !courant.current.etat?.session?.pret,
            fixe: courant.current.vue !== "accueil",
            fond: fondDe(courant.current.etat?.jeux.find((j) => j.cle === courant.current.cle)),
          })}
        />
        {vue === "accueil" && !etat.session && <Ambiance habits={habits} />}
        <div className="contenu" inert={occupe}>
          <Entete
            etat={etat}
            console={vue === "accueil" ? laConsole : undefined}
            changerConsole={(choisie) => {
              setConsoleChoisie(choisie);
              localStorage.console = choisie;
            }}
            demander={setQuestion}
          />
          <BandeauMaj etat={etat} />
          {vue === "accueil" &&
            (lesConsoles.length > 0 && !jeu ? (
              <Reconnus
                etat={etat}
                console={laConsole}
                cle={autre}
                setCle={setAutre}
                ajouter={() => setAjout(true)}
                options={() => aller("options")}
              />
            ) : jeu ? (
              <Accueil etat={etat} jeu={jeu} setCle={setCle} aller={aller} choisir={() => setAjout(true)} />
            ) : (
              <section className="vide">
                <h1>{t("Insère ton premier jeu")}</h1>
                <p>{t("Choisis ton dossier de ROM, ou dépose-le ici.")}</p>
                <div className="barre">
                  <button data-premier className="fort" onClick={dossier}>
                    {t("Choisir un dossier")}
                  </button>
                  <button onClick={choisir}>{t("Choisir un seul fichier")}</button>
                </div>
              </section>
            ))}
          {vue === "nouvelle" && jeu?.libre && (
            <JeuLibre
              key={jeu.cle}
              jeu={jeu}
              fermer={accueil}
              lancer={(nom) => {
                accueil();
                agir("nouvelleRun", { cle: jeu.cle, normale: true, nom });
              }}
            />
          )}
          {vue === "nouvelle" && jeu && !jeu.libre && (
            <NouvellePartie
              key={jeu.cle}
              etat={etat}
              jeu={jeu}
              demander={setQuestion}
              fermer={accueil}
              lancer={(prereglage, options, nom) => {
                if (!options) {
                  accueil();
                  return void agir("nouvelleRun", { cle: jeu.cle, normale: true, nom });
                }
                commencerRun({
                  etat,
                  cle: jeu.cle,
                  options,
                  prereglage,
                  nom,
                  demander: setQuestion,
                  avant: () => setVue("accueil"),
                });
              }}
            />
          )}
          {vue === "sauvegardes" && jeu && (
            <Sauvegardes
              etat={etat}
              jeu={jeu}
              fermer={accueil}
              demander={setQuestion}
              statistiques={() => aller("statistiques")}
              importer={() => setImportation({})}
              objets={(run) => {
                aller("banque");
                setPartieAuxObjets(run);
              }}
              arrivee={arrivee}
            />
          )}
          {vue === "statistiques" && jeu && (
            <Statistiques etat={etat} jeu={jeu} fermer={() => aller("sauvegardes")} />
          )}
          {vue === "succes" && jeu && <PageSucces jeu={jeu} fermer={accueil} demander={setQuestion} />}
          {vue === "banque" && (
            <PageBanque
              etat={etat}
              objetsPour={partieAuxObjets}
              fermer={() => aller(partieAuxObjets ? "sauvegardes" : "accueil")}
              demander={setQuestion}
            />
          )}
          {vue === "enligne" && <PageEnLigne etat={etat} fermer={accueil} demander={setQuestion} />}
          {vue === "echange" && <PageEchange etat={etat} />}
          {vue === "options" && (
            <OptionsPage
              etat={etat}
              jeu={jeu}
              fermer={accueil}
              demander={setQuestion}
              regler={regler}
              touches={() => aller("touches")}
              couleurs={() => aller("couleurs")}
              themes={() => aller("themes")}
              dossier={dossier}
              relire={async () => recu(await agir("relireDossier"))}
            />
          )}
          {vue === "couleurs" && <PageCouleurs etat={etat} fermer={() => aller("options")} />}
          {vue === "themes" && (
            <PageThemes etat={etat} fermer={() => aller("options")} demander={setQuestion} />
          )}
          {vue === "touches" && <PageTouches etat={etat} fermer={() => aller("options")} />}
        </div>
        {(!etat.session?.pret || etat.session.menu || !etat.session.integre) && (
          <Barre entree={entree} langue={etat.langue} />
        )}
        {occupe &&
          (etat.session?.pret && !etat.session.fin ? (
            <Partie
              etat={etat}
              regler={regler}
              demander={setQuestion}
              dire={(texte) => setMessage({ genre: "info", texte })}
            />
          ) : (
            <Machine etat={etat} jeu={jeu} theme={theme} />
          ))}
        {ajout && <AjouterJeux fermer={() => setAjout(false)} dossier={dossier} fichier={choisir} />}
        {bilan && !occupe && <BilanDossier bilan={bilan} fermer={() => setBilan(null)} />}
        {!occupe && !bilan && etat.nouveautes.length > 0 && (
          <QuoiDeNeuf versions={etat.nouveautes} fermer={() => agir("nouveautesLues")} />
        )}
        {question && <Confirmer question={question} fermer={() => setQuestion(null)} />}
        {importation && (
          <ImporterSauvegarde
            etat={etat}
            fichier={importation.fichier}
            fermer={() => setImportation(null)}
            arrivee={({ run, jeu: cleDuJeu }) => {
              setImportation(null);
              setConsoleChoisie(etat.jeux.find((j) => j.cle === cleDuJeu)?.console ?? laConsole);
              setCle(cleDuJeu);
              setArrivee(run);
              aller("sauvegardes");
            }}
          />
        )}
        {message && (
          <div className={`message ${message.genre}`} role="alert">
            <span>{message.texte}</span>
            {message.opengl && (
              <button onClick={() => relancerAvecOpengl(message.opengl!)}>{t("Relancer avec OpenGL")}</button>
            )}
            {message.genre === "erreur" && <button onClick={() => setMessage(null)}>{t("Fermer")}</button>}
          </div>
        )}
      </main>
    </StyleDesImages>
  );
}
