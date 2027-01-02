import { compter, region, t } from "../electron/lib/langue.cjs";
import type { Options } from "../electron/lib/catalogue.cjs";
import type { CouleursDuTheme } from "../electron/lib/couleurs.cjs";
import type { Touches } from "../electron/lib/touches.cjs";
import type { Combinaisons } from "../electron/lib/combinaisons.cjs";
export type { Options };
export type Emplacement = {
  n: number;
  date: number;
  temps: number;
  image: boolean;
  nom?: string;
  depassee: boolean;
};
export type Limite = { rang: number; total: number; niveau: number; nom: string | null; lieu: string };

export type Run = {
  id: string;
  jeu: string;
  nom: string;
  numero?: number;
  prereglage?: string;
  nomPrereglage?: string;
  mods?: string[];
  options: Options | null;
  strict?: boolean;
  /** Un Pokémon mort reste à 0 PV, même soigné. */
  definitif?: boolean;
  strictLeve?: boolean;
  morts: number;
  limite: Limite | null;
  creee: number;
  jouee: number | null;
  temps: number;
  reprise: boolean;
  emplacements: Emplacement[];
  regles: { nom: string; regles: string[] }[] | null;
  finie?: boolean;
  allegee?: boolean;
  /** Gardée exprès par le joueur après la défaite. */
  gardee?: boolean;
  /** S'efface quand elle est perdue ou remplacée. */
  ephemere: boolean;
  soins: { faits: number; max: number; plus: boolean; ligue: boolean | null } | null;
  meneur: { nom: string; niveau: number } | null;
};

export type Graphismes = { nettete: number; filtre: string; contours: number; dessin?: string };

export type Jeu = {
  graphismes: Graphismes;
  cle: string;
  nom: string;
  console: string;
  famille: string;
  /** Un ROM hack ou un fangame : il se joue tel quel, et n'a pas de famille. */
  libre: boolean;
  /** Un ROM hack que Cartouche connaît : il a aussi le randomizer et la fiche. */
  hack: boolean;
  /** Les objets que Nintendo distribuait pour ce jeu, chacun pour aller chercher un Pokémon. */
  objetsEvenement: { numero: number; nom: string; pokemon: string; lieu: string }[];
  intacte: boolean;
  depart: boolean;
  logo: string | null;
  choixFond: string;
  illustration: boolean;
  fond: { genre: "image" | "partie" | "heros"; version: number } | null;
};

/** Jeu reconnu dans le dossier, d'une console que Cartouche ne lance pas encore. */
export type Autre = { cle: string; console: string; nom: string; logo: string | null };

export type Bilan = {
  trouves: { console: string; noms: string[] }[];
  soucis: { fichier: string; texte: string }[];
  doubles: number;
  ignores: number;
  archives: number;
};

export type Prereglage = { id: string; nom: string; options: Options };

export type Reglages = {
  son: boolean;
  /** Dans une fenêtre, au lieu du plein écran. */
  fenetre: boolean;
  volume: number;
  theme: "nuit" | "console" | "pixel";
  couleurs: Partial<Record<"nuit" | "console" | "pixel", CouleursDuTheme>>;
  themesCss: string[];
  disposition: string;
  affichageDs: "ecrans" | "large";
  affichageGba: "origine" | "large";
  multiExp: boolean;
  niveauLimite: boolean;
  commandes: string;
  obs: boolean;
  discord: boolean;
  rendu: string;
  fiche: boolean;
  images: "3d" | "2d";
  langue: "auto" | "fr" | "en";
  touches: Touches;
  raccourcis: Combinaisons;
  favoris: number[];
  /** Les préréglages fournis que le joueur a supprimés. */
  prereglagesCaches: string[];
  /** Ordre des jeux choisi à la main. Vide : le plus joué en premier. */
  ordre: string[];
  trackerTheme: "classique" | "violet" | "clair";
  trackerAdversaire: boolean;
  trackerEffets: boolean;
  trackerIcones: boolean;
  trackerCouleurs: boolean;
  trackerSoins: "pourcent" | "pv";
  trackerBadges: boolean;
  trackerLieu: boolean;
  trackerNote: boolean;
  trackerCoup: boolean;
  trackerTemps: boolean;
  trackerEquipe: boolean;
  trackerSexe: boolean;
  /** Montrer les types de l'adversaire, même tirés au hasard. */
  trackerTypes: boolean;
  /** Demander avant d'effacer l'ancienne run. */
  prevenir: boolean;
  /** Annoncés avec un son, sans son, ou pas du tout. */
  succes: "son" | "muet" | "non";
};

export type ThemeCss = { fichier: string; nom: string; auteur: string; version: number; actif: boolean };

export type Tirage = {
  favoris: { nom: string; place: number; origine: string }[];
  hasard: { place: number; origine: string };
};

export type Maj = {
  version: string | null;
  notes: string;
  phase: "repos" | "telechargement" | "installation";
  part: number;
  vuLe: number;
};

export type Succes = {
  id: string;
  groupe: string;
  rang: "bronze" | "argent" | "or" | "platine";
  titre: string;
  texte: string;
  but: number;
  fait: number;
  date: number | null;
};

/** « iv » : PV, attaque, défense, att. spé., déf. spé., vitesse. null si on ne les connaît pas. */
export type Lie = { pid: number; nom: string; image: string; mort: boolean; iv: number[] | null };

/** Ce que fait l'ami en ce moment. */
export type Statut = {
  lieu: string;
  badges: number | null;
  combat: { nom: string; niveau: number; sauvage: boolean } | null;
  equipe: { nom: string; image: string; niveau: number; pv: number; pvMax: number }[];
};

export type AmiLie = { joueur: string; nom: string; vu: number; autreJeu: boolean; statut: Statut | null };

/** « autres » : dans l'ordre de « amis ». « jouee » : ma rencontre est passée, sans capture dans l'équipe. */
export type Paire = { zone: string; moi: Lie | null; autres: (Lie | null)[]; jouee: boolean };

/** Le Soul Link de la partie en cours. */
export type Lien = {
  /** Un seul Pokémon par zone, et les perdus restent K.O. */
  nuzlocke: boolean;
  bloquable: boolean;
  bloques: (Lie & { zone: string; raison: "zone" | "mort" | "lien" })[];
  /** Mon nom, vide tant qu'on ne le connaît pas. */
  nom: string;
  amis: AmiLie[];
  /** Joueurs au plus dans un salon. */
  places: number;
  /** null : la partie n'est dans aucun salon. */
  code: string | null;
  enLigne: boolean;
  complet: boolean;
  paires: Paire[];
  ignores: (Lie & { zone: string })[];
};

/** Le mien est encore debout, mais un de ses liens est mort. */
export const auPc = ({ moi, autres }: Paire) => !!moi && !moi.mort && autres.some((x) => x?.mort);
export const perdus = (lien: Lien | null) => (lien?.paires ?? []).filter(auPc).map((x) => x.moi!);

export type Nouveaute = { version: string; points: string[] };

/** « cle » : le secret partagé avec cet ami. « vu » : la dernière fois qu'il était connecté. */
export type Ami = { id: string; pseudo: string; cle: string; depuis: number; vu: number };

export type EnLigne = { pseudo: string; visible: boolean; amis: Ami[] };

export type Etat = {
  enligne: EnLigne;
  reglages: Reglages;
  themes: ThemeCss[];
  langue: "fr" | "en";
  version: string;
  maj: Maj;
  nouveautes: Nouveaute[];
  /** Un cadeau attend d'être récupéré. */
  cadeau: boolean;
  carte: { rendu: string; nom: string | null } | null;
  /** Les rendus possibles sur ce système : la question ne se pose que s'il y en a plusieurs. */
  rendus: string[];
  rendusDs: string[];
  prets: boolean;
  tache: { texte: string; part: number | null; brasse?: boolean } | null;
  /** Des touches changées en pleine partie, pas encore lues par l'émulateur. */
  touchesAReprendre: boolean;
  session: {
    run: string;
    pret: boolean;
    temps: number;
    vitesse: number;
    /** Celles que l'émulateur sait tenir. */
    vitesses: number[];
    menu: boolean;
    /** La page transmet-elle la manette au jeu ? */
    relais: boolean;
    fin: boolean;
    integre: boolean;
    fiche: boolean;
    disposition: string;
    inverse: boolean;
    console: "3ds" | "ds" | "gba" | "gbc" | "gb";
    /** Une GBA, une Game Boy, ou une DS en large : rien à disposer. */
    unEcran: boolean;
  } | null;
  tirage: Tirage | null;
  enchaine: { run: string; suivante: boolean } | null;
  lien: Lien | null;
  mesPrereglages: Prereglage[];
  adresseObs: string;
  /** FullDex peut servir sur ce système. */
  fulldex: boolean;
  supprimees: { dossier: string; nom: string; jeu: string; date: number }[];
  outils: { nom: string; version: string; licence: string; depot: string }[];
  jeux: Jeu[];
  dossier: string | null;
  absents: string[];
  autres: Autre[];
  runs: Run[];
};

export type Attaque = {
  nom: string;
  type: string | null;
  genre: string | null;
  puissance: number;
  precision: number;
  pp: number;
  ppMax: number;
  effet: number | null;
  ancienne?: boolean;
};

export type Fiche = {
  jeu: string;
  badges: { type: string; nom: string | null; pris: boolean }[] | null;
  /** Où est le joueur, et les Pokémon sauvages déjà vus là. Avant la 3DS seulement. */
  lieu: { nom: string; vus: { image: string; nom: string; niveaux: [number, number] }[] } | null;
  coup: { nom: string; degats: number } | null;
  equipe: { image: string; nom: string; niveau: number; pv: number; pvMax: number; actif: boolean }[];
  moi: {
    sexe: string | null;
    image: string;
    nom: string;
    niveau: number;
    pv: number;
    pvMax: number;
    types: string[];
    talent: string;
    alerte: string | null;
    stats: number[];
    total: number | null;
    nature: { haut: number; bas: number } | null;
    boosts: number[] | null;
    attaques: Attaque[];
    evolution: string[];
    niveaux: number[];
    /** Type d'attaque et ce qu'il multiplie, sans ceux qui font ×1. */
    defenses: [string, number][];
    prochaine: number | null;
    apprises: [number, number] | null;
    objet: string | null;
    natureNom: string | null;
    soins: { pv: number; objets: number; etats: number } | null;
  };
  ennemi: {
    image: string;
    nom: string;
    niveau: number;
    types: string[];
    total: number | null;
    boosts: number[];
    attaques: Attaque[];
    espece: number;
    evolution: string[];
    niveaux: number[];
    defenses: [string, number][];
    /** Un par Pokémon du dresseur : encore debout ou non. */
    equipe: boolean[];
    vues: string[];
    sexe: string | null;
    note: string;
    prochaine: number | null;
    apprises: [number, number] | null;
    fois: number;
    avant: number | null;
    marques: number[];
  } | null;
};

export type Message = {
  texte: string;
  genre: "info" | "erreur";
  /** Une partie arrêtée avec Vulkan : on propose de la relancer avec OpenGL. */
  opengl?: string;
};

declare global {
  interface Window {
    cartouche: {
      action(nom: string, ...a: unknown[]): Promise<{ valeur?: any; erreur?: string }>;
      cheminDe(f: File): string;
      surEtat(f: (e: Etat) => void): void;
      surFiche(f: (x: Fiche | null) => void): void;
      surManette(f: (genre: "xbox" | "autre", lue: ManetteLue | null) => void): void;
      surSucces(f: (rang: Succes["rang"]) => void): void;
      surMessage(f: (m: Message) => void): void;
    };
  }
}

let direErreur: (m: Message) => void = () => {};

export const brancherErreurs = (f: typeof direErreur) => {
  direErreur = f;
};

/** Renvoie undefined et affiche le message si l'action échoue. */
export async function agir(nom: string, ...a: unknown[]) {
  const reponse = await window.cartouche.action(nom, ...a);
  if (reponse.erreur) {
    direErreur({ texte: reponse.erreur, genre: "erreur" });
    return undefined;
  }
  return reponse.valeur ?? true;
}

export const duree = (ms: number) => {
  const minutes = Math.floor(ms / 60000);
  return minutes < 1
    ? t("moins d'une minute")
    : minutes < 60
      ? `${minutes} min`
      : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")}`;
};

/** 3:07:42, pour le chrono en direct. */
export const chrono = (ms: number) => {
  const secondes = Math.floor(ms / 1000);
  const d = (n: number) => String(n).padStart(2, "0");
  return `${Math.floor(secondes / 3600)}:${d(Math.floor(secondes / 60) % 60)}:${d(secondes % 60)}`;
};

export const pluriel = compter;

const ANCIENS: Record<string, string> = {
  leger: "Léger",
  hardcore: "Hardcore",
  chaos: "Chaos",
  personnalise: "Personnalisé",
  normale: "Vanilla",
  "Sans randomisation": "Vanilla",
};

export const nomPrereglage = ({ nomPrereglage: nom, prereglage }: Run) =>
  t(ANCIENS[nom ?? prereglage ?? ""] ?? nom ?? "Personnalisé");

export const quand = (t: number) =>
  new Date(t).toLocaleString(region(), { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

export type Vue =
  | "accueil"
  | "nouvelle"
  | "sauvegardes"
  | "options"
  | "touches"
  | "couleurs"
  | "themes"
  | "statistiques"
  | "succes"
  | "banque"
  | "enligne"
  | "echange";

export const phraseEffacer = (noms: string[]) =>
  noms.length > 1
    ? t`${noms.join(", ")} seront effacées. Leurs statistiques restent. Pour garder une run, renomme-la.`
    : t`${noms[0]} sera effacée. Ses statistiques restent. Pour garder une run, renomme-la.`;

/**
 * Les runs qu'une nouvelle run efface : une seule run IronMon à la fois par jeu, les autres parties ne
 * bougent pas.
 */
export const remplacees = (runs: Run[], cle: string, options: Options) =>
  options.ironmon && options.ironmon !== "non" ? runs.filter((r) => r.jeu === cle && r.ephemere) : [];

/** « nePlus » : ce que fait la case « Ne plus demander », si la question peut être passée. */
export type Question = { titre: string; texte: string; oui: string; faire: () => void; nePlus?: () => void };

/** Une manette lue hors de la page, dans la disposition « standard » du navigateur. Une Xbox n'a pas d'« id ». */
export type ManetteLue = { id?: string; boutons: boolean[]; axes: number[] };
export type Entree = "clavier" | "manette" | "souris";
