// Ce que deux Cartouche se disent. Un message inconnu ou mal formé est ignoré.

/** À augmenter quand deux versions ne peuvent plus échanger ensemble. */
export const PROTOCOLE = 2;

/** Le Pokémon tel qu'il voyage. Son contenu est contrôlé par le programme (electron/lib/colis.cjs). */
export type Colis = { octets: string; generation: number };

/** « moi » et « toi » : les numéros des deux offres, vus par celui qui envoie. */
type Accord = { moi: number; toi: number };

export type Message =
  | { genre: "bonjour"; protocole: number; pseudo: string; graine: string }
  | { genre: "inviter" }
  | { genre: "quitter" }
  | { genre: "annuler" }
  | { genre: "poser"; numero: number; colis: Colis | null }
  | ({ genre: "valider"; jeton: string } & Accord)
  | ({ genre: "pret" } & Accord)
  /** Après une coupure : « cet échange a-t-il eu lieu chez toi ? » */
  | { genre: "question"; echange: string }
  | { genre: "reponse"; echange: string; conclu: boolean };

const JETON = /^[0-9a-f-]{36}$/;
/** Le nom d'un échange : les jetons des deux joueurs. */
const ECHANGE = /^[0-9a-f-]{36} [0-9a-f-]{36}$/;
export const nomEchange = (jetons: string[]) => [...jetons].sort().join(" ");

const estNumero = (valeur: unknown) => Number.isSafeInteger(valeur) && (valeur as number) >= 0;
const estAccord = ({ moi, toi }: Record<string, unknown>) => estNumero(moi) && estNumero(toi);
const estColis = (valeur: any) =>
  valeur === null || (typeof valeur === "object" && typeof valeur.octets === "string");

const CONTROLES: Record<Message["genre"], (recu: Record<string, unknown>) => boolean> = {
  bonjour: ({ protocole, pseudo, graine }) =>
    estNumero(protocole) && typeof pseudo === "string" && /^[0-9a-f]{64}$/.test(String(graine)),
  inviter: () => true,
  quitter: () => true,
  annuler: () => true,
  poser: ({ numero, colis }) => estNumero(numero) && estColis(colis),
  valider: (recu) => estAccord(recu) && JETON.test(String(recu.jeton)),
  pret: estAccord,
  question: ({ echange }) => ECHANGE.test(String(echange)),
  reponse: ({ echange, conclu }) => ECHANGE.test(String(echange)) && typeof conclu === "boolean",
};

export function lireMessage(recu: unknown): Message | null {
  if (!recu || typeof recu !== "object") return null;
  const { genre } = recu as { genre?: unknown };
  if (typeof genre !== "string" || !Object.hasOwn(CONTROLES, genre)) return null;
  return CONTROLES[genre as Message["genre"]](recu as Record<string, unknown>) ? (recu as Message) : null;
}
