// Lit le bloc fait par electron/lib/modele/vivant.cjs.
type Tableau = { debut: number; nombre: number };

export type Texture = {
  nom: string;
  /** 2 : l'image est plaquée comme un reflet. */
  genre: number;
  sx: number;
  sy: number;
  r: number;
  tx: number;
  ty: number;
  u: number;
  v: number;
};

/** Les réglages de la puce graphique de la console pour une matière. */
export type Matiere = {
  etages: { src: number; op: number; mode: number; coul: number; k: number }[];
  garder: number;
  tampon: number;
  alpha: number;
  melange: number;
  faces: number;
  profondeur: number;
  pochoir: number;
  poser: number;
  sources: number[];
  consts: number[];
  choix: number[];
  tex: Texture[];
};

type Partie<T> = {
  mat: Matiere;
  rang: number;
  prio: number;
  pos: T;
  norm: T;
  coul: T;
  uv: T[];
  os: T;
  poids: T;
  subs: { rigide: boolean; os: number[]; tri: T }[];
};

/** La place d'un mouvement parmi toutes les images. */
export type Suite = { debut: number; nombre: number };
export type Geste = "sortie" | "cri";

type Entete = {
  suites: { attente: Suite; marche?: Suite } & Partial<Record<Geste, Suite>>;
  /** Ce qu'un cycle de marche fait parcourir, en unités du modèle. */
  foulee: number;
  nombreOs: number;
  peau: Tableau;
  monde: Tableau | null;
  parties: Partie<Tableau>[];
  textures: Record<string, { l: number; h: number; px: Tableau }>;
};

export function lireBloc(bloc: ArrayBuffer) {
  const taille = new DataView(bloc).getUint32(0, true);
  const entete: Entete = JSON.parse(new TextDecoder().decode(new Uint8Array(bloc, 4, taille)));
  const base = 4 + taille;
  const reels = ({ debut, nombre }: Tableau) => new Float32Array(bloc, base + debut, nombre);
  const courts = ({ debut, nombre }: Tableau) => new Uint16Array(bloc, base + debut, nombre);
  const octets = ({ debut, nombre }: Tableau) => new Uint8Array(bloc, base + debut, nombre);
  return {
    suites: entete.suites,
    foulee: entete.foulee,
    nombreOs: entete.nombreOs,
    peau: reels(entete.peau),
    monde: entete.monde && reels(entete.monde),
    parties: entete.parties.map((partie) => ({
      ...partie,
      pos: reels(partie.pos),
      norm: reels(partie.norm),
      coul: reels(partie.coul),
      uv: partie.uv.map(reels),
      os: octets(partie.os),
      poids: reels(partie.poids),
      subs: partie.subs.map((sub) => ({ ...sub, tri: courts(sub.tri) })),
    })),
    textures: Object.fromEntries(
      Object.entries(entete.textures).map(([nom, { l, h, px }]) => [nom, { l, h, px: octets(px) }]),
    ),
  };
}

export type Bloc = ReturnType<typeof lireBloc>;
