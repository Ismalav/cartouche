import CREDITS from "../electron/lib/credits.json";
import { sonSucces } from "./sons";
import { useState } from "react";
import { agir, pluriel, quand, type Etat, type Jeu, type Nouveaute, type Question } from "./pont";
import { t } from "../electron/lib/langue.cjs";
import { unSeulEcran } from "../electron/lib/plan.cjs";
import { Choix } from "./Choix";
import { Curseur } from "./Curseur";
import { ReglagesImage } from "./Graphismes";
import { couper, phraseMaj, QuoiDeNeuf } from "./Habillage";
import { LigneDossier } from "./Dossier";
import { Raccourcis } from "./Raccourcis";

export function OptionsPage({
  etat,
  jeu,
  fermer,
  demander,
  regler,
  touches,
  couleurs,
  themes,
  dossier,
  relire,
}: {
  etat: Etat;
  jeu?: Jeu;
  fermer: () => void;
  demander: (q: Question) => void;
  regler: (k: any, v: any) => void;
  touches: () => void;
  couleurs: () => void;
  themes: () => void;
  dossier: () => void;
  relire: () => void;
}) {
  const reglages = etat.reglages;
  const maj = etat.maj;
  const [cherche, setCherche] = useState(false);
  const [historique, setHistorique] = useState<Nouveaute[] | null>(null);
  return (
    <section className="page" data-rubriques>
      <h1>{t("Options")}</h1>
      <Choix
        premier
        nom={t("Thème")}
        valeur={reglages.theme}
        choix={[
          ["nuit", t("Nuit violette")],
          ["console", t("Console")],
          ["pixel", t("Pixel")],
        ]}
        changer={(v) => v !== reglages.theme && couper(() => regler("theme", v))}
      />
      <div className="ligne">
        <div>
          <strong>{t("Couleurs")}</strong>
        </div>
        <button onClick={couleurs}>{t("Changer les couleurs")}</button>
      </div>
      <div className="ligne">
        <div>
          <strong>{t("Thèmes CSS")}</strong>
        </div>
        <button onClick={themes}>{t("Mes thèmes")}</button>
      </div>
      <Choix
        nom={t("Affichage")}
        valeur={reglages.fenetre}
        choix={[
          [false, t("Plein écran")],
          [true, t("Fenêtré")],
        ]}
        changer={(v) => regler("fenetre", v)}
      />
      <LigneDossier etat={etat} choisir={dossier} relire={relire} />
      <Choix
        nom={t("Langue")}
        valeur={reglages.langue}
        choix={[
          ["auto", t("Automatique")],
          ["fr", "Français"],
          ["en", "English"],
        ]}
        changer={(v) => regler("langue", v)}
      />
      <Choix
        nom={t("Son")}
        valeur={reglages.son}
        choix={[
          [true, t("Activé")],
          [false, t("Coupé")],
        ]}
        changer={(v) => regler("son", v)}
      />
      <Curseur nom={t("Volume")} valeur={reglages.volume} changer={(v) => regler("volume", v)} />
      <Choix
        nom={t("Succès")}
        valeur={reglages.succes}
        choix={[
          ["son", t("Avec un son")],
          ["muet", t("Sans son")],
          ["non", t("Désactivés")],
        ]}
        changer={(valeur) => {
          regler("succes", valeur);
          if (valeur === "son") sonSucces("or");
        }}
      />
      {!etat.jeux.every((j) => unSeulEcran(j.console)) && (
        <Choix
          nom={t("Écrans du jeu")}
          valeur={reglages.disposition}
          choix={[
            ["large", t("Grand et petit")],
            ["incruste", t("Petit dans le grand")],
            ["cote", t("Côte à côte")],
            ["hybride", jeu?.console === "ds" ? t("L'un sur l'autre") : t("Hybride")],
            ["unique", t("Un seul")],
          ]}
          changer={(v) => regler("disposition", v)}
        />
      )}
      {etat.fulldex && etat.jeux.some((j) => j.console === "ds") && (
        <Choix
          nom={t("Jeux DS")}
          aide={
            reglages.affichageDs === "large" ? t("Avec FullDex. Musique normale en accéléré.") : undefined
          }
          valeur={reglages.affichageDs}
          choix={[
            ["ecrans", t("Deux écrans")],
            ["large", t("Un grand écran")],
          ]}
          changer={(v) => regler("affichageDs", v)}
        />
      )}
      {etat.fulldex && etat.jeux.some((j) => j.console === "gba") && (
        <Choix
          nom={t("Jeux GBA")}
          aide={
            reglages.affichageGba === "large" ? t("Avec FullDex. Musique normale en accéléré.") : undefined
          }
          valeur={reglages.affichageGba}
          choix={[
            ["origine", t("Image d'origine")],
            ["large", t("Image large")],
          ]}
          changer={(v) => regler("affichageGba", v)}
        />
      )}
      {etat.fulldex && (reglages.affichageDs === "large" || reglages.affichageGba === "large") && (
        <Choix
          nom={t("Expérience pour toute l'équipe")}
          aide={t("Avec FullDex. Sauf en IronMon.")}
          valeur={reglages.multiExp}
          choix={[
            [true, t("Oui")],
            [false, t("Non")],
          ]}
          changer={(v) => regler("multiExp", v)}
        />
      )}
      {etat.fulldex && reglages.affichageGba === "large" && (
        <Choix
          nom={t("Niveau limité par les badges")}
          aide={t("Jeux GBA, avec FullDex. Sauf en IronMon.")}
          valeur={reglages.niveauLimite}
          choix={[
            [true, t("Oui")],
            [false, t("Non")],
          ]}
          changer={(v) => regler("niveauLimite", v)}
        />
      )}
      <Choix
        nom={t("Fiche du Pokémon")}
        valeur={reglages.fiche}
        choix={[
          [true, t("Affichée")],
          [false, t("Cachée")],
        ]}
        changer={(v) => regler("fiche", v)}
      />
      <Choix
        nom={t("Images des Pokémon")}
        valeur={reglages.images}
        choix={[
          ["3d", "3D"],
          ["2d", "2D"],
        ]}
        changer={(v) => regler("images", v)}
      />
      <Choix
        nom={t("Prévenir avant d'effacer une run IronMon")}
        valeur={reglages.prevenir}
        choix={[
          [true, t("Oui")],
          [false, t("Non")],
        ]}
        changer={(v) => regler("prevenir", v)}
      />
      {!!reglages.ordre.length && (
        <div className="ligne">
          <div>
            <strong>{t("Ordre des jeux")}</strong>
            <p>{t("Rangé à la main.")}</p>
          </div>
          <button onClick={() => agir("ranger", [])}>{t("Le plus joué en premier")}</button>
        </div>
      )}
      <Choix
        nom={t("Commandes en jeu")}
        valeur={reglages.commandes}
        choix={[
          ["auto", t("Automatique")],
          ["clavier", t("Clavier")],
          ["manette", t("Manette")],
        ]}
        changer={(v) => regler("commandes", v)}
      />
      <div className="ligne">
        <div>
          <strong>{t("Touches du jeu")}</strong>
        </div>
        <button onClick={touches}>{t("Changer les touches")}</button>
      </div>
      <Choix
        nom={t("Affichage pour OBS")}
        aide={reglages.obs ? t`Source Navigateur : ${etat.adresseObs}` : undefined}
        valeur={reglages.obs}
        choix={[
          [true, t("Activé")],
          [false, t("Coupé")],
        ]}
        changer={(v) => regler("obs", v)}
      />
      <Choix
        nom={t("Statut Discord")}
        aide={t("Tes amis voient le jeu auquel tu joues.")}
        valeur={reglages.discord}
        choix={[
          [true, t("Activé")],
          [false, t("Coupé")],
        ]}
        changer={(v) => regler("discord", v)}
      />
      {etat.rendus.length > 1 && (
        <Choix
          nom={t("Carte graphique")}
          aide={etat.carte?.nom ?? undefined}
          valeur={reglages.rendu}
          choix={[
            ["auto", t("Automatique")],
            ["vulkan", "Vulkan"],
            ["opengl", "OpenGL"],
          ]}
          changer={(v) => regler("rendu", v)}
        />
      )}
      {jeu && (
        <>
          <h2>{jeu.nom}</h2>
          <ReglagesImage jeu={jeu} rendusDs={etat.rendusDs} />
          <Choix
            nom={t("Arrière-plan")}
            valeur={jeu.choixFond === "image" && !jeu.illustration ? "auto" : jeu.choixFond}
            choix={[
              ["auto", jeu.libre ? t("Automatique") : t("Légendaire en 3D")],
              ...(jeu.illustration ? [["image", t("Illustration 2D")] as [string, string]] : []),
              ["partie", t("Dernière partie")],
              ["perso", t("Mon image")],
              ["dessin", t("Paysage")],
            ]}
            changer={(v) => agir("choisirFond", jeu.cle, v)}
          />
          <div className="ligne">
            <div>
              <strong>{t("Retirer de la liste")}</strong>
              <p>{t("Ta ROM et tes runs sont conservées.")}</p>
            </div>
            <button
              onClick={() =>
                demander({
                  titre: t`Retirer ${jeu.nom} ?`,
                  texte: t("Ta ROM et tes runs sont conservées."),
                  oui: t("Retirer"),
                  faire: () => {
                    agir("retirerJeu", jeu.cle);
                    fermer();
                  },
                })
              }
            >
              {t("Retirer")}
            </button>
          </div>
        </>
      )}
      <h2>{t("Raccourcis")}</h2>
      <Raccourcis etat={etat} />
      <h2>{t("Captures et copies")}</h2>
      <div className="ligne">
        <div>
          <strong>{t("Captures d'écran")}</strong>
          <p>{t("Dans Images, Cartouche.")}</p>
        </div>
        <button onClick={() => agir("ouvrirCaptures")}>{t("Ouvrir le dossier")}</button>
      </div>
      {etat.supprimees.map((copie) => (
        <div className="ligne" key={copie.dossier}>
          <div>
            <strong>{copie.nom}</strong>
            <p>{t`Run supprimée le ${quand(copie.date)}`}</p>
          </div>
          <button onClick={() => agir("restaurerRun", copie.dossier)}>{t("Restaurer")}</button>
        </div>
      ))}
      {!!etat.supprimees.length && (
        <div className="ligne">
          <div>
            <strong>{t("Libérer de la place")}</strong>
          </div>
          <button
            onClick={() =>
              demander({
                titre: t("Effacer les runs supprimées ?"),
                texte: t`${pluriel(etat.supprimees.length, "run")} : effacement définitif.`,
                oui: t("Effacer"),
                faire: () => agir("viderSupprimees"),
              })
            }
          >
            {t("Effacer")}
          </button>
        </div>
      )}
      <h2>{t("Mise à jour")}</h2>
      <div className="ligne">
        <div>
          <strong>{maj.version ? phraseMaj(maj) : t`Tu as la version ${etat.version}`}</strong>
          <p className="notes">
            {maj.version ? maj.notes : maj.vuLe ? t("Aucune version plus récente.") : ""}
          </p>
        </div>
        {maj.version ? (
          maj.phase === "repos" && <button onClick={() => agir("installerMaj")}>{t("Mettre à jour")}</button>
        ) : (
          <button
            disabled={cherche}
            onClick={async () => {
              setCherche(true);
              await agir("verifierMaj");
              setCherche(false);
            }}
          >
            {cherche ? t("Recherche…") : t("Rechercher")}
          </button>
        )}
      </div>
      <div className="ligne">
        <div>
          <strong>{t("Quoi de neuf")}</strong>
        </div>
        <button onClick={async () => setHistorique(await agir("nouveautes"))}>{t("Voir")}</button>
      </div>
      <div className="ligne">
        <div>
          <strong>{t("Un bug ?")}</strong>
          <p>{t("Un fichier texte sur ton Bureau, à envoyer sur le Discord. Sans ton nom.")}</p>
        </div>
        <button onClick={() => agir("creerRapport")}>{t("Créer un rapport")}</button>
      </div>
      {historique && <QuoiDeNeuf versions={historique} fermer={() => setHistorique(null)} />}
      <h2>{t("Logiciels utilisés")}</h2>
      {etat.outils.map((outil, i) => (
        <div className="ligne" key={outil.nom}>
          <div>
            <strong>
              {outil.nom} {outil.version}
            </strong>
            <p>{t`Logiciel libre, licence ${outil.licence}`}</p>
          </div>
          <button onClick={() => agir("ouvrirDepot", i)}>{t("Voir le projet")}</button>
        </div>
      ))}
      <h2>{t("Merci à")}</h2>
      {CREDITS.map((credit, i) => (
        <div className="ligne" key={credit.nom}>
          <div>
            <strong>{credit.nom}</strong>
            <p>{t(credit.role)}</p>
          </div>
          <button onClick={() => agir("ouvrirCredit", i)}>{t("Voir le projet")}</button>
        </div>
      ))}
      <div className="barre">
        <button data-retour onClick={fermer}>
          {t("Retour")}
        </button>
      </div>
    </section>
  );
}
