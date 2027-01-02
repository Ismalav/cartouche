// Ce que le Soul Link montre de l'ami et des Pokémon liés, dans le panneau du jeu comme dans le menu.
import { Modele } from "../Pokemon";
import { t } from "../../electron/lib/langue.cjs";
import { quand, type AmiLie, type Lie, type Lien } from "../pont";

/** Sans nouvelles depuis plus longtemps, on dit de quand date ce qui est affiché. */
const RECENT = 5 * 60000;

export const nomMoi = (lien: Lien) => lien.nom || t("Moi");
export const nomAmi = (ami: AmiLie) => ami.nom || t("Mon ami");

/** Où est l'ami, contre qui il se bat, et son équipe avec ses PV. « serre » : plusieurs amis à montrer. */
export function Compagnon({ ami, jeu, serre }: { ami: AmiLie; jeu: string; serre?: boolean }) {
  const { statut } = ami;
  const combat = statut?.combat;
  return (
    <div className={serre ? "cadre compagnon serre" : "cadre compagnon"}>
      <p>
        <b>{nomAmi(ami)}</b>
        <span>{statut ? statut.lieu : t("N'est pas en jeu")}</span>
      </p>
      {statut && (
        <p>
          <span>
            {combat
              ? combat.sauvage
                ? t`Face à ${combat.nom} sauvage, N. ${combat.niveau}`
                : t`Contre un dresseur : ${combat.nom}, N. ${combat.niveau}`
              : t("Se promène")}
          </span>
          {statut.badges !== null && <span>{t`Badges : ${statut.badges}`}</span>}
        </p>
      )}
      {statut && (
        <div className="equipe-ami">
          {statut.equipe.map((p, i) => (
            <span
              key={i}
              className={p.pv ? undefined : "ko"}
              title={`${p.nom}, ${t`N. ${p.niveau}`}, ${p.pv}/${p.pvMax}`}
            >
              <Modele jeu={jeu} nom={p.image} texte="" />
              {!serre && <small>{t`N. ${p.niveau}`}</small>}
              <i>
                <i
                  className={p.pv * 5 <= p.pvMax ? "bas" : p.pv * 2 <= p.pvMax ? "moyen" : undefined}
                  style={{ width: `${(100 * p.pv) / Math.max(1, p.pvMax)}%` }}
                />
              </i>
            </span>
          ))}
        </div>
      )}
      {Date.now() - ami.vu > RECENT && <p className="date">{t`Vu : ${quand(ami.vu)}`}</p>}
    </div>
  );
}

/** Les IV du Pokémon survolé. */
export function Iv({ x }: { x: Lie }) {
  const noms = [t("PV"), t("Att"), t("Déf"), t("AtS"), t("DéS"), t("Vit")];
  return (
    <div className="cadre iv">
      <p>
        <b>{x.nom}</b>
        <span>{x.iv ? t`IV : ${x.iv.reduce((a, b) => a + b, 0)} sur 186` : t("IV inconnus")}</span>
      </p>
      {x.iv && (
        <div>
          {x.iv.map((v, i) => (
            <span key={i} className={v === 31 ? "parfait" : v <= 5 ? "faible" : undefined}>
              <small>{noms[i]}</small>
              <b>{v}</b>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
