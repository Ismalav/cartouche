// La liaison directe entre deux joueurs. Des relais publics servent à se trouver ; ensuite, tout passe
// d'un PC à l'autre, chiffré.
import { getRelaySockets, joinRoom, type JsonValue } from "trystero";
import { lireMessage, type Message } from "./messages";

const APPLI = "ismalav/cartouche";
const TAILLE_MAX = 16 * 1024;

export type Liaison = { envoyer: (message: Message) => void; fermer: () => void };

export type Ecoute = {
  /** L'autre joueur est là. « id » : son identité, la même à chaque fois. */
  arrivee: (id: string) => void;
  depart: () => void;
  message: (message: Message) => void;
  erreur?: (code: string) => void;
};

/** Fermetures en cours : une salle ne se rouvre pas avant d'être quittée. */
const fermetures = new Map<string, Promise<void>>();

/** « attendu » : seul ce joueur est écouté. */
export function relier(
  { salle, cle, attendu }: { salle: string; cle: string; attendu?: string },
  ecoute: Ecoute,
): Liaison {
  let fermee = false;
  let quitter = async () => {};
  let envoyer = (_message: Message) => {};

  const ouvrir = () => {
    const piece = joinRoom(
      { appId: APPLI, password: cle, identity: "local", maxUsers: 2, maxReceiveBytes: TAILLE_MAX },
      salle,
    );
    const canal = piece.makeAction<JsonValue>("message");
    let autre: string | null = null;
    quitter = () => piece.leave();
    envoyer = (message) => {
      if (autre) canal.send(message as JsonValue, { target: autre }).catch(() => {});
    };
    piece.onPeerJoin(({ peerId, userId }) => {
      if (fermee || autre || (attendu && userId !== attendu)) return;
      autre = peerId;
      ecoute.arrivee(userId);
    });
    piece.onPeerLeave(({ peerId }) => {
      if (fermee || peerId !== autre) return;
      autre = null;
      ecoute.depart();
    });
    canal.onMessage((recu, { peerId }) => {
      const message = lireMessage(recu);
      if (!fermee && message && peerId === autre) ecoute.message(message);
    });
    piece.onError(({ code }) => !fermee && ecoute.erreur?.(code));
  };

  const avant = fermetures.get(salle);
  if (avant) avant.then(() => !fermee && ouvrir());
  else ouvrir();
  return {
    envoyer: (message) => envoyer(message),
    fermer: () => {
      fermee = true;
      const fin = quitter()
        .catch(() => {})
        .then(() => {
          if (fermetures.get(salle) === fin) fermetures.delete(salle);
        });
      fermetures.set(salle, fin);
    },
  };
}

/** Au moins un relais répond-il ? Sinon, le joueur n'a sans doute pas Internet. */
export const relaisJoignables = () =>
  Object.values(getRelaySockets()).some((prise) => prise.readyState === WebSocket.OPEN);
