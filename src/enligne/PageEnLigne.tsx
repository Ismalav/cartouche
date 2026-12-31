// En ligne : le pseudo, les amis, et le salon qui sert à rencontrer quelqu'un la première fois.
import { useEffect, useState } from "react";
import { t } from "../../electron/lib/langue.cjs";
import { Choix } from "../Choix";
import { Nom } from "../Nom";
import { premier } from "../navigation";
import { agir, quand, type Ami, type EnLigne, type Etat, type Question } from "../pont";
import { decliner, fermerSalon, ouvrirSalon, proposer, useReseau, type Salon } from "./reseau";
import { lireCode, montrerCode } from "./secrets";

const PSEUDO_MAX = 16;

const Prudence = () => (
  <p className="prudence">
    {t(
      "Vos deux PC se parlent directement : l'autre joueur peut voir ton adresse IP. Joue avec des gens de confiance.",
    )}
  </p>
);

export function PageEnLigne({
  etat,
  fermer,
  demander,
}: {
  etat: Etat;
  fermer: () => void;
  demander: (question: Question) => void;
}) {
  const { enligne } = etat;
  const { salon } = useReseau();
  useEffect(() => fermerSalon, []);
  useEffect(() => {
    requestAnimationFrame(premier);
  }, [!!enligne.pseudo, !!salon]);
  if (!enligne.pseudo) return <PremiereFois fermer={fermer} />;
  return (
    <section className="page enligne">
      <h1>{t("En ligne")}</h1>
      <div className="deux">
        <div>
          <h2>{t("Jouer avec quelqu'un")}</h2>
          {salon ? <SalonOuvert salon={salon} /> : <Entrer />}
          <Prudence />
          <h2>{t("Toi")}</h2>
          <Nom
            de="pseudo"
            nom={enligne.pseudo}
            titre={t("Pseudo")}
            garder={(pseudo) => agir("choisirPseudo", pseudo)}
          />
          <Choix
            nom={t("Visible par tes amis")}
            valeur={enligne.visible}
            choix={[
              [true, t("Oui")],
              [false, t("Non")],
            ]}
            changer={(visible) => agir("seMontrer", visible)}
          />
        </div>
        <div>
          <h2>{t("Amis")}</h2>
          <Amis enligne={enligne} demander={demander} />
        </div>
      </div>
      <div className="barre">
        <button data-retour onClick={fermer}>
          {t("Retour")}
        </button>
      </div>
    </section>
  );
}

function PremiereFois({ fermer }: { fermer: () => void }) {
  const [pseudo, setPseudo] = useState("");
  return (
    <section className="page enligne">
      <h1>{t("En ligne")}</h1>
      <form
        onSubmit={(evenement) => {
          evenement.preventDefault();
          if (pseudo.trim()) agir("choisirPseudo", pseudo);
        }}
      >
        <h2>{t("Choisis un pseudo")}</h2>
        <input
          type="text"
          className="champ"
          data-premier
          aria-label={t("Pseudo")}
          value={pseudo}
          maxLength={PSEUDO_MAX}
          spellCheck={false}
          onChange={(evenement) => setPseudo(evenement.target.value)}
        />
        <Prudence />
        <div className="barre">
          <button className="fort" disabled={!pseudo.trim()}>
            {t("Continuer")}
          </button>
          <button type="button" data-retour onClick={fermer}>
            {t("Retour")}
          </button>
        </div>
      </form>
    </section>
  );
}

function Entrer() {
  const [saisi, setSaisi] = useState("");
  const code = lireCode(saisi);
  return (
    <div className="entrer">
      <button className="fort" data-premier onClick={() => ouvrirSalon()}>
        {t("Créer un salon")}
      </button>
      <form
        onSubmit={(evenement) => {
          evenement.preventDefault();
          if (code) ouvrirSalon(code);
        }}
      >
        <input
          type="text"
          className="champ"
          aria-label={t("Code du salon")}
          placeholder={t("Code du salon")}
          value={saisi}
          maxLength={12}
          spellCheck={false}
          onChange={(evenement) => setSaisi(evenement.target.value)}
        />
        <button disabled={!code}>{t("Rejoindre")}</button>
      </form>
    </div>
  );
}

const SOUCIS: Record<NonNullable<Salon["souci"]>, () => string> = {
  personne: () => t("Personne pour l'instant. Vérifie le code."),
  internet: () => t("Impossible de joindre Internet."),
  complet: () => t("Ce salon est déjà complet."),
  bloque: () => t("Une de vos deux connexions bloque la liaison directe."),
  version: () => t("Vous n'avez pas la même version de Cartouche."),
};

function SalonOuvert({ salon }: { salon: Salon }) {
  const [copie, setCopie] = useState(false);
  const code = montrerCode(salon.code);
  return (
    <div className="salon">
      <p className="code">{code}</p>
      <p role="status">
        {salon.souci
          ? SOUCIS[salon.souci]()
          : salon.cree
            ? t("Donne ce code à ton ami.")
            : t("Connexion en cours")}
      </p>
      <div className="barre">
        {salon.cree && (
          <button
            className="fort"
            data-premier
            onClick={async () => setCopie(!!(await agir("copier", code)))}
          >
            {copie ? t("Copié") : t("Copier")}
          </button>
        )}
        <button onClick={fermerSalon}>{t("Annuler")}</button>
      </div>
    </div>
  );
}

function Amis({ enligne, demander }: { enligne: EnLigne; demander: (question: Question) => void }) {
  const { connectes } = useReseau();
  if (!enligne.amis.length) return <p>{t("Les joueurs que tu rencontres apparaîtront ici.")}</p>;
  const present = ({ id }: Ami) => connectes.includes(id);
  const liste = [...enligne.amis].sort(
    (a, b) => Number(present(b)) - Number(present(a)) || a.pseudo.localeCompare(b.pseudo),
  );
  const oublier = ({ id, pseudo }: Ami) =>
    demander({
      titre: t`Retirer ${pseudo} de tes amis ?`,
      texte: t("Il faudra un nouveau code pour vous retrouver."),
      oui: t("Retirer"),
      faire: () => agir("oublierAmi", id),
    });
  return (
    <ul className="amis">
      {liste.map((ami) => (
        <LigneAmi key={ami.id} ami={ami} present={present(ami)} oublier={() => oublier(ami)} />
      ))}
    </ul>
  );
}

function LigneAmi({ ami, present, oublier }: { ami: Ami; present: boolean; oublier: () => void }) {
  const { recues, envoyees } = useReseau();
  const propose = recues.includes(ami.id);
  const attendu = envoyees.includes(ami.id);
  const situation = propose
    ? t("Te propose un échange")
    : attendu
      ? t("Proposition envoyée")
      : present
        ? t("Connecté")
        : t`Vu le ${quand(ami.vu)}`;
  return (
    <li className={present ? "present" : undefined}>
      <i />
      <div>
        <strong>{ami.pseudo}</strong>
        <span>{situation}</span>
      </div>
      {present && !attendu && (
        <button className={propose ? "fort" : undefined} onClick={() => proposer(ami)}>
          {propose ? t("Accepter") : t("Échanger")}
        </button>
      )}
      {(propose || attendu) && (
        <button onClick={() => decliner(ami.id)}>{propose ? t("Refuser") : t("Annuler")}</button>
      )}
      {!present && <button onClick={oublier}>{t("Retirer")}</button>}
    </li>
  );
}
