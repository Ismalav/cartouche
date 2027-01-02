import { agir } from "../pont";
import { NOMBRE_DE_FONDS } from "./fonds";
import { t } from "../../electron/lib/langue.cjs";

export type Attaque = { id: number; nom: string; type: string; pp: number; ppMax: number };

/** Les listes de six nombres suivent l'ordre PV, attaque, défense, spéciales, vitesse. */
export type Pokemon = {
  generation: number;
  espece: number;
  nom: string;
  surnom: string | null;
  niveau: number;
  sexe: string | null;
  shiny: boolean;
  /** Le nombre qui décide s'il est shiny : il l'est sous le seuil du jeu. */
  eclat: number;
  oeuf: boolean;
  types: string[];
  talent: string;
  nature: string;
  effetNature: { haut: number; bas: number } | null;
  objet: string | null;
  ball: string;
  attaques: Attaque[];
  base: number[];
  individuelles: number[];
  effort: number[];
  stats: number[];
  dresseur: string;
  numeroDresseur: number;
  origine: string;
  lieu: string;
  niveauRencontre: number;
  date: string | null;
  image: { jeu: string | null; nom: string };
  /** Le jeu modifié d'où il vient, ou null : il ne va que là. */
  monde: string | null;
  /** Dans une partie : il est déjà dans la banque, tel quel. */
  garde?: boolean;
  /** Dans la banque : la partie d'où il vient. */
  venu?: { jeu: string | null; run: string | null; ami: string | null; date: number };
  /** Dans la banque : la partie qui a encore le même, envoyé avant la 1.17.0. */
  dans?: { run: string; jeu: string } | null;
  /** Offert avec une mise à jour de Cartouche. */
  cadeau?: { version: string; histoire: string };
};

/** « equipe » : les six Pokémon qui accompagnent le joueur, montrés comme une boîte. */
export type Boite = {
  nom: string;
  places: (Pokemon | null)[];
  equipe?: boolean;
  /** « dessin/3 » ou « platine/17 ». Sans lui, chaque boîte a son dessin. */
  fond?: string;
  /** La couleur qui va avec le fond d'un jeu. */
  cadre?: string;
};

/** « double » : un autre jeu de la liste a déjà le même. */
export type FondsDunJeu = { jeu: string; fonds: { couleur: string; double: boolean }[] };

/** « lieu » : où l'utiliser. « pokemon » : ceux qu'il permet d'attraper. */
export type ObjetCle = {
  numero: number;
  nom: string;
  possede: boolean;
  lieu: string;
  pokemon: Pick<Pokemon, "nom" | "image">[];
};

export type Partie = {
  run: string;
  jeu: string;
  monde: string | null;
  nom: string;
  dresseur: string;
  generation: number;
  seuilShiny: number;
  /** Pourquoi elle ne peut pas recevoir de Pokémon, ou null. */
  refus: string | null;
  reprise: boolean;
  /** Des sauvegardes instantanées peuvent encore être chargées. */
  instantanees: boolean;
  /** Ceux qui ouvrent un événement de ce jeu. Vide s'il n'en a pas. */
  objets: ObjetCle[];
  equipe: Pokemon[];
  boites: Boite[];
};

export type Banque = { boites: Boite[]; parties: Partie[]; fonds: FondsDunJeu[] };

/** Une distribution officielle d'autrefois. « langue » : celle où elle est sortie. */
export type Evenement = {
  generation: number;
  numero: number;
  espece: number;
  forme: number;
  nom: string;
  niveau: number;
  shiny: boolean;
  oeuf: boolean;
  titre: string;
  dresseur: string;
  langue: string;
  annee: number | null;
  attaques: string[];
  image: Pokemon["image"];
};

export type Place = { boite: number; place: number };

export type Notice = { categorie: string; texte: string; jeu: string };

export const compte = (places: (Pokemon | null)[]) => places.filter(Boolean).length;

export const typeDe = (pokemon: Pokemon | null | undefined) =>
  pokemon && !pokemon.oeuf ? `t-${pokemon.types[0].toLowerCase()}` : "t-vide";

export const appeler = (pokemon: Pokemon) => (pokemon.oeuf ? t("Œuf") : (pokemon.surnom ?? pokemon.nom));

export const nomBoite = (boite: Boite, numero: number) => boite.nom || t`Boîte ${numero + 1}`;

export const fondDe = (boite: Boite, numero: number) => boite.fond ?? `dessin/${numero % NOMBRE_DE_FONDS}`;

export const ouvrir = (): Promise<Banque | undefined> => agir("ouvrirBanque");

/** Les boîtes seules, sans relire les parties. */
export const ouvrirBoites = (): Promise<Banque | undefined> => agir("ouvrirBoites");

/** « boite » null : l'équipe. « place » null : toute la boîte. */
export const deposer = (
  run: string,
  boite: number | null,
  place: number | null,
): Promise<{ texte: string; vue: Banque } | undefined> => agir("deposerPokemon", run, boite, place);

/** « place » null : toute la boîte. */
export const envoyer = (
  run: string,
  boite: number,
  place: number | null,
): Promise<{ texte: string; vue: Banque } | undefined> => agir("envoyerPokemon", run, boite, place);

export const donnerBonbons = (
  run: string,
  nombre: number,
): Promise<{ texte: string; vue: Banque } | undefined> => agir("donnerBonbons", run, nombre);

export const donnerObjet = (
  run: string,
  numero: number,
): Promise<{ texte: string; vue: Banque } | undefined> => agir("donnerObjet", run, numero);

/** « boite » null : l'équipe. */
export const brancherCable = (
  run: string,
  boite: number | null,
  place: number,
): Promise<{ texte: string; vue: Banque } | undefined> => agir("brancherCable", run, boite, place);

export const annulerTransfert = (): Promise<Banque | undefined> => agir("annulerTransfert");

/** « true » si le joueur ferme la fenêtre sans choisir. */
export const importer = (): Promise<{ copies: number; vue: Banque } | true | undefined> =>
  agir("importerPokemon");

export const exporter = (
  boite: number,
  place: number | null,
): Promise<{ exportes: number } | true | undefined> => agir("exporterPokemon", boite, place);

export const listerEvenements = (): Promise<Evenement[] | undefined> => agir("listerEvenements");

export const recupererEvenement = ({
  generation,
  numero,
}: Evenement): Promise<{ texte: string; vue: Banque } | undefined> =>
  agir("recupererEvenement", generation, numero);

export const notice = (espece: number, jeu: string | null): Promise<Notice | true | undefined> =>
  agir("noticePokemon", espece, jeu);

export const deplacer = (de: Place, vers: Place): Promise<Banque | undefined> =>
  agir("deplacerBanque", de, vers);

export const relacher = (ou: Place): Promise<Banque | undefined> => agir("relacherBanque", ou);

export const nommer = (boite: number, nom: string): Promise<Banque | undefined> =>
  agir("nommerBoite", boite, nom);

/** « boite » null : toutes. */
export const decorer = (boite: number | null, fond: string): Promise<Banque | undefined> =>
  agir("decorerBoite", boite, fond);
