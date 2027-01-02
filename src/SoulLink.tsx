// Le Soul Link, dans le menu de la partie : le salon, puis les liens zone par zone.
import { useEffect, useState } from "react";
import { t } from "../electron/lib/langue.cjs";
import { Modele } from "./Pokemon";
import { Choix } from "./Choix";
import { premier } from "./navigation";
import { agir, auPc, type AmiLie, type Lie, type Lien, type Question } from "./pont";
import { Compagnon, Iv, nomAmi, nomMoi } from "./tracker/Compagnon";

function Entrer({ fermer }: { fermer: () => void }) {
  const [code, setCode] = useState("");
  const rejoindre = () => agir("rejoindreSalon", code);
  return (
    <>
      <p>
        {t(
          "Joue à plusieurs, jusqu'à quatre, chacun sur son PC. Vos Pokémon attrapés dans la même zone sont liés : si l'un tombe, les autres sont perdus.",
        )}
      </p>
      <div className="commandes">
        <button className="fort" data-premier onClick={() => agir("creerSalon")}>
          {t("Créer un salon")}
        </button>
      </div>
      <div className="commandes">
        <input
          type="text"
          className="champ"
          maxLength={20}
          aria-label={t("Code reçu de ton ami")}
          placeholder={t("Code reçu de ton ami")}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.stopPropagation();
            rejoindre();
          }}
        />
        <button disabled={!code.trim()} onClick={rejoindre}>
          {t("Rejoindre")}
        </button>
      </div>
      <div className="barre">
        <button data-retour onClick={fermer}>
          {t("Retour")}
        </button>
      </div>
    </>
  );
}

const RAISONS = {
  zone: "Zone déjà jouée",
  mort: "K.O.",
  lien: "Son lien est mort",
};

function Regles({ lien }: { lien: Lien }) {
  return (
    <>
      {lien.bloquable && (
        <Choix
          nom={t("Règles Nuzlocke")}
          aide={t(
            "Seule la première rencontre de chaque zone compte, prise ou ratée. Les captures en trop et les Pokémon perdus restent à 0 PV. Ceux qu'on t'offre ne comptent pas.",
          )}
          valeur={lien.nuzlocke}
          choix={[
            [true, t("Activées")],
            [false, t("Coupées")],
          ]}
          changer={(v) => agir("reglerNuzlocke", v)}
        />
      )}
      {lien.bloquable && lien.bloques.length > 0 && (
        <>
          <h3>{t("Bloqués")}</h3>
          {lien.bloques.map((x) => (
            <div key={x.pid} className="commandes ignore">
              <span>{`${x.nom}, ${x.zone} : ${t(RAISONS[x.raison])}`}</span>
              {x.raison === "zone" && (
                <button onClick={() => agir("corrigerLien", x.pid, "permis", true)}>{t("Autoriser")}</button>
              )}
              {x.raison === "mort" && (
                <button onClick={() => agir("corrigerLien", x.pid, "mort", false)}>
                  {t("Marquer vivant")}
                </button>
              )}
            </div>
          ))}
        </>
      )}
      {lien.ignores.length > 0 && (
        <>
          <h3>{t("Ignorés")}</h3>
          {lien.ignores.map((x) => (
            <div key={x.pid} className="commandes ignore">
              <span>{`${x.nom}, ${x.zone}`}</span>
              <button onClick={() => agir("corrigerLien", x.pid, "ignore", false)}>{t("Compter")}</button>
            </div>
          ))}
        </>
      )}
    </>
  );
}

export function SoulLink({
  lien,
  jeu,
  dire,
  demander,
  fermer,
}: {
  lien: Lien | null;
  jeu: string;
  dire: (x: string) => void;
  demander: (q: Question) => void;
  fermer: () => void;
}) {
  useEffect(premier, [!lien?.code]);
  const [survol, setSurvol] = useState<Lie | null>(null);
  if (!lien?.code)
    return (
      <div>
        {lien && <Regles lien={lien} />}
        <h2>{t("Soul Link (bêta)")}</h2>
        <Entrer fermer={fermer} />
      </div>
    );
  const copier = async () => {
    await navigator.clipboard.writeText(lien.code!);
    dire(t("Code copié."));
  };
  const quitter = () =>
    demander({
      titre: t("Quitter le salon ?"),
      texte: t("Tes amis ne recevront plus rien de cette partie. Avec le même code, tu pourras revenir."),
      oui: t("Quitter le salon"),
      faire: () => agir("quitterSalon"),
    });
  const retirer = (a: AmiLie) =>
    demander({
      titre: t`Retirer ${nomAmi(a)} ?`,
      texte: t("Ses Pokémon ne seront plus liés aux tiens. S'il joue encore, il reviendra tout seul."),
      oui: t("Retirer"),
      faire: () => agir("retirerAmi", a.joueur),
    });
  const image = (x: Lie) => (
    <span
      className={x.mort ? "lie ko" : "lie"}
      onMouseEnter={() => setSurvol(x)}
      onMouseLeave={() => setSurvol(null)}
    >
      {survol === x && <Iv x={x} />}
      <Modele jeu={jeu} nom={x.image} texte="" />
      {x.nom}
    </span>
  );
  return (
    <div>
      <h2>{t("Soul Link (bêta)")}</h2>
      <p className="code-salon">{lien.code}</p>
      <p>
        {!lien.enLigne
          ? t("Connexion au salon…")
          : lien.amis.length
            ? t`${lien.amis.length + 1} joueurs sur ${lien.places}. Le même code sert pour tous.`
            : t("Donne ce code à tes amis. Ils l'entrent dans ce même menu, pendant leur partie.")}
      </p>
      <label className="pseudo">
        <span>{t("Ton pseudo")}</span>
        <input
          type="text"
          className="champ"
          maxLength={16}
          defaultValue={lien.nom}
          onBlur={(e) => e.target.value !== lien.nom && agir("nommerDresseur", e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.stopPropagation();
            e.currentTarget.blur();
          }}
        />
      </label>
      <div className="tracker en-menu">
        {lien.amis.map((a) => (
          <div key={a.joueur} className="ami-menu">
            <Compagnon ami={a} jeu={jeu} />
            {a.autreJeu && (
              <p className="souci">{t`${nomAmi(a)} joue à un autre jeu : vos zones ne correspondent pas.`}</p>
            )}
            <button className="retirer" onClick={() => retirer(a)}>
              {t`Retirer ${nomAmi(a)}`}
            </button>
          </div>
        ))}
      </div>
      {lien.complet && (
        <p className="souci">
          {t(
            "Le salon est plein : une personne de plus utilise ce code, elle est ignorée. Retire un ami pour lui faire une place.",
          )}
        </p>
      )}
      {!lien.paires.length ? (
        <p>{t("Aucun Pokémon pour l'instant. Ils arrivent ici dès qu'ils sont dans ton équipe.")}</p>
      ) : (
        <table className="liens-soul">
          <thead>
            <tr>
              <th>{t("Zone")}</th>
              <th>{nomMoi(lien)}</th>
              {lien.amis.map((a) => (
                <th key={a.joueur}>{nomAmi(a)}</th>
              ))}
              <th />
            </tr>
          </thead>
          <tbody>
            {lien.paires.map((paire, i) => {
              const { zone, moi, autres, jouee } = paire;
              return (
                <tr key={i} className={[moi, ...autres].some((x) => x?.mort) ? "rompu" : undefined}>
                  <td>{zone}</td>
                  <td>
                    {moi ? image(moi) : jouee ? t("Zone déjà jouée") : t("Pas encore attrapé")}
                    {auPc(paire) && <strong className="souci">{t("Au PC !")}</strong>}
                  </td>
                  {autres.map((x, k) => (
                    <td key={k}>{x ? image(x) : autres.length > 1 ? "–" : t("Pas encore attrapé")}</td>
                  ))}
                  <td>
                    {moi && (
                      <div className="commandes">
                        <button onClick={() => agir("corrigerLien", moi.pid, "mort", !moi.mort)}>
                          {moi.mort ? t("Marquer vivant") : t("Marquer K.O.")}
                        </button>
                        <button onClick={() => agir("corrigerLien", moi.pid, "ignore", true)}>
                          {t("Ignorer")}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <Regles lien={lien} />
      <div className="barre">
        <button data-retour data-premier onClick={fermer}>
          {t("Retour")}
        </button>
        <button onClick={copier}>{t("Copier le code")}</button>
        <button onClick={quitter}>{t("Quitter le salon")}</button>
      </div>
    </div>
  );
}
