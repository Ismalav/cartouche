// Le déroulement d'un échange, du même côté pour les deux joueurs. Chacun pose un Pokémon, voit celui de
// l'autre, puis valide. Ensuite chaque Cartouche met le Pokémon reçu à l'abri, le dit à l'autre, et ne
// rend le sien qu'après avoir reçu la même réponse. Si elle se perd, l'échange attend leurs retrouvailles.
import type { Banque, Place, Pokemon } from "../banque/modele";
import { nomEchange, type Colis, type Message } from "./messages";

const ATTENTE_MAX = 30_000;

type Offre = { numero: number; colis: Colis | null; pokemon: Pokemon | null };

export type EtatEchange = {
  /** « attente » : la liaison est tombée au dernier moment, la fin se décide aux retrouvailles. */
  etape: "choix" | "envoi" | "fini" | "attente" | "parti";
  mien: Pokemon | null;
  ou: Place | null;
  sien: Pokemon | null;
  jeValide: boolean;
  ilValide: boolean;
  recu: Pokemon | null;
  donne: Pokemon | null;
  /** La banque après l'échange. */
  banque: Banque | null;
};

export type Echange = ReturnType<typeof creerEchange>;

export function creerEchange({
  ami,
  pseudo,
  envoyer,
  agir,
  change,
  attend,
}: {
  ami: string;
  pseudo: string;
  envoyer: (message: Message) => void;
  agir: (nom: string, ...parametres: unknown[]) => Promise<any>;
  change: (etat: EtatEchange) => void;
  /** L'échange vient d'être mis en attente. */
  attend: () => void;
}) {
  const mien: Offre & { ou: Place | null } = { numero: 0, colis: null, pokemon: null, ou: null };
  const sien: Offre = { numero: 0, colis: null, pokemon: null };
  let etape: EtatEchange["etape"] = "choix";
  let jeValide = false;
  let ilValide = false;
  /** Tirés à chaque accord : ensemble, ils nomment l'échange. */
  let monJeton = "";
  let sonJeton = "";
  let jeSuisPret = false;
  /** L'autre est parti : après l'échange réussi, il n'y en aura pas de second. */
  let seul = false;
  let ilEstPret = false;
  let recu: Pokemon | null = null;
  let donne: Pokemon | null = null;
  let banque: Banque | null = null;
  let minuteur: ReturnType<typeof setTimeout> | undefined;

  const montrer = () =>
    change({
      etape,
      mien: mien.pokemon,
      ou: mien.ou,
      sien: sien.pokemon,
      jeValide,
      ilValide,
      recu,
      donne,
      banque,
    });

  /** Une chose à la fois, dans l'ordre d'arrivée. */
  let file: Promise<unknown> = Promise.resolve();
  const chacunSonTour =
    <P extends unknown[]>(faire: (...parametres: P) => unknown) =>
    (...parametres: P) =>
      (file = file.then(() => faire(...parametres)).then(montrer));

  const accord = () => ({ moi: mien.numero, toi: sien.numero });
  const memeAccord = ({ moi, toi }: { moi: number; toi: number }) =>
    moi === sien.numero && toi === mien.numero;

  const oublierAccord = () => {
    clearTimeout(minuteur);
    jeValide = ilValide = jeSuisPret = ilEstPret = false;
  };

  /** Rien n'a été donné : le Pokémon mis à l'abri est oublié. */
  async function revenirAuChoix() {
    if (jeSuisPret) await agir("abandonnerEchange");
    oublierAccord();
    etape = "choix";
  }

  async function avancer() {
    if (etape !== "choix" || !jeValide || !ilValide) return;
    etape = "envoi";
    montrer();
    const { ou, colis } = mien;
    const pret = await agir("preparerEchange", {
      ...ou,
      id: nomEchange([monJeton, sonJeton]),
      ami,
      octets: colis!.octets,
      recu: sien.colis,
      pseudo,
    });
    if (!pret) {
      envoyer({ genre: "annuler" });
      return revenirAuChoix();
    }
    jeSuisPret = true;
    envoyer({ genre: "pret", ...accord() });
    minuteur = setTimeout(() => {
      envoyer({ genre: "quitter" });
      couper();
    }, ATTENTE_MAX);
    if (ilEstPret) await conclure();
  }

  async function conclure() {
    clearTimeout(minuteur);
    const nouvelle = await agir("conclureEchange");
    if (!nouvelle) return void (await perdreLaLiaison());
    [recu, donne, banque] = [sien.pokemon, mien.pokemon, nouvelle];
    viderLesOffres();
    oublierAccord();
    etape = "fini";
  }

  function viderLesOffres() {
    Object.assign(mien, { colis: null, pokemon: null, ou: null });
    Object.assign(sien, { colis: null, pokemon: null });
  }

  async function perdreLaLiaison() {
    seul = true;
    if (etape !== "choix" && etape !== "envoi") return;
    const suspendu = jeSuisPret && (await agir("suspendreEchange"));
    oublierAccord();
    recu = suspendu ? sien.pokemon : null;
    etape = suspendu ? "attente" : "parti";
    if (suspendu) attend();
  }

  async function changerMonOffre(ou: Place | null, pokemon: Pokemon | null) {
    if (etape !== "choix") return;
    const colis: Colis | null = ou && ((await agir("emballerPokemon", ou.boite, ou.place)) ?? null);
    if (ou && !colis) return;
    Object.assign(mien, { numero: mien.numero + 1, colis, pokemon, ou });
    oublierAccord();
    envoyer({ genre: "poser", numero: mien.numero, colis });
  }

  async function changerSonOffre(numero: number, colis: Colis | null) {
    if (numero <= sien.numero) return;
    if (etape === "envoi") await revenirAuChoix();
    oublierAccord();
    Object.assign(sien, { numero, colis, pokemon: null });
    if (!colis) return;
    montrer();
    sien.pokemon = (await agir("regarderPokemon", colis)) ?? null;
  }

  function validerMonCote() {
    if (etape !== "choix" || !mien.pokemon || !sien.pokemon) return;
    jeValide = true;
    monJeton = crypto.randomUUID();
    envoyer({ genre: "valider", jeton: monJeton, ...accord() });
    return avancer();
  }

  async function lire(message: Message) {
    switch (message.genre) {
      case "poser":
        return changerSonOffre(message.numero, message.colis);
      case "valider":
        if (etape !== "choix" || !memeAccord(message) || !sien.pokemon) return;
        ilValide = true;
        sonJeton = message.jeton;
        return avancer();
      case "pret":
        if (!jeValide || !memeAccord(message)) return;
        ilEstPret = true;
        return jeSuisPret ? conclure() : undefined;
      case "annuler":
        return etape === "envoi" ? revenirAuChoix() : undefined;
      case "quitter":
        return perdreLaLiaison();
    }
  }

  const couper = chacunSonTour(perdreLaLiaison);

  return {
    montrer,
    poser: chacunSonTour((ou: Place, pokemon: Pokemon) => changerMonOffre(ou, pokemon)),
    retirer: chacunSonTour(() => changerMonOffre(null, null)),
    valider: chacunSonTour(validerMonCote),
    recevoir: chacunSonTour(lire),
    couper,
    /** Après un échange réussi, pour en faire un autre. */
    continuer: chacunSonTour(() => {
      if (etape === "fini") etape = seul ? "parti" : "choix";
    }),
  };
}
