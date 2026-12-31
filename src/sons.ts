// Sons fabriqués à la volée, propres à chaque thème. Nuit violette reprend les sons de Cap (lame, métal,
// koto).
export type Son = "bouge" | "valide" | "retour" | "page" | "insere" | "erreur";
/** Les sons des menus restent plus bas que le jeu. */
const niveauDe = (volume: number) => volume / 300;
let niveau = niveauDe(45);
let ctx: AudioContext | null = null;
let sortie: GainNode;
let souffleur: AudioBuffer;
let repos = 0;
let actif = true;
let theme = "nuit";

export const reglerSons = (a: boolean, t: string, volume: number) => {
  actif = a;
  theme = t;
  niveau = niveauDe(volume);
  if (ctx) sortie.gain.value = niveau;
};

function pret() {
  if (!ctx) {
    ctx = new AudioContext();
    const lim = ctx.createDynamicsCompressor();
    sortie = ctx.createGain();
    sortie.gain.value = niveau;
    sortie.connect(lim).connect(ctx.destination);
    souffleur = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = souffleur.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") ctx.resume();
  // Une sortie audio ouverte fait travailler le processeur même en silence.
  clearTimeout(repos);
  repos = window.setTimeout(() => ctx?.suspend(), 5000);
  return ctx;
}

const env = (t: number, force: number, montee: number, duree: number) => {
  const gain = ctx!.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(force, t + montee);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  gain.connect(sortie);
  return gain;
};

function onde(
  t: number,
  type: OscillatorType,
  frequence: number,
  force: number,
  duree: number,
  vers = frequence,
) {
  const oscillateur = ctx!.createOscillator();
  oscillateur.type = type;
  oscillateur.frequency.setValueAtTime(frequence, t);
  if (vers !== frequence) oscillateur.frequency.exponentialRampToValueAtTime(vers, t + duree * 0.6);
  oscillateur.connect(env(t, force, 0.004, duree));
  oscillateur.start(t);
  oscillateur.stop(t + duree + 0.05);
}

function souffle(t: number, duree: number, depart: number, arrivee: number, force: number) {
  const source = ctx!.createBufferSource();
  const filtre = ctx!.createBiquadFilter();
  source.buffer = souffleur;
  filtre.type = "bandpass";
  filtre.Q.value = 1.4;
  filtre.frequency.setValueAtTime(depart, t);
  filtre.frequency.exponentialRampToValueAtTime(arrivee, t + duree);
  source.connect(filtre).connect(env(t, force, duree * 0.4, duree));
  source.start(t, Math.random() * 0.4, duree + 0.05);
}

const metal = (t: number, f: number) =>
  [2093, 3322, 4790].forEach((x, i) => onde(t, "sine", x, f / (i + 1.4), 0.5 - i * 0.09));

const corde = (t: number, frequence: number, force: number) => {
  onde(t, "triangle", frequence, force, 0.8);
  onde(t, "sine", frequence * 2.01, force * 0.35, 0.4);
  onde(t, "sawtooth", frequence * 1.003, force * 0.12, 0.1);
};

const bois = (t: number, frequence: number, force: number, d = 0.22) => {
  onde(t, "sine", frequence, force, d);
  onde(t, "sine", frequence * 3.93, force * 0.25, 0.06);
};

const clac = (t: number) => {
  souffle(t, 0.05, 1800, 700, 1);
  onde(t, "square", 190, 0.35, 0.07, 80);
  souffle(t + 0.09, 0.04, 3200, 1500, 0.8);
  onde(t + 0.09, "sine", 120, 0.9, 0.16, 55);
};

/** Une note de console portable : onde carrée, coupée net. */
const bip = (t: number, f: number, v: number, d = 0.07) => onde(t, "square", f, v * 0.45, d);

const SONS: Record<string, Record<Son, (t: number) => void>> = {
  nuit: {
    bouge: (t) => {
      souffle(t, 0.07, 2600, 5200, 0.22);
      onde(t, "triangle", 587, 0.1, 0.09);
    },
    valide: (t) => {
      souffle(t, 0.14, 1200, 6500, 0.35);
      corde(t + 0.04, 440, 0.45);
    },
    retour: (t) => corde(t, 220, 0.4),
    page: (t) => {
      souffle(t, 0.3, 500, 4200, 0.6);
      metal(t + 0.17, 0.08);
    },
    insere: (t) => {
      clac(t);
      metal(t + 0.12, 0.16);
      [293.66, 392, 587.33].forEach((f, i) => corde(t + 0.2 + i * 0.09, f, 0.35));
    },
    erreur: (t) => {
      corde(t, 155.56, 0.5);
      corde(t + 0.12, 146.83, 0.5);
    },
  },
  pixel: {
    bouge: (t) => bip(t, 1046.5, 0.16, 0.045),
    valide: (t) => {
      bip(t, 987.77, 0.24);
      bip(t + 0.06, 1318.5, 0.24, 0.16);
    },
    retour: (t) => {
      bip(t, 659.25, 0.22);
      bip(t + 0.06, 440, 0.22, 0.12);
    },
    page: (t) => [523.25, 659.25, 783.99].forEach((f, i) => bip(t + i * 0.05, f, 0.18, 0.09)),
    insere: (t) => {
      clac(t);
      [523.25, 783.99, 1046.5, 1568].forEach((f, i) => bip(t + 0.18 + i * 0.08, f, 0.24, 0.2));
    },
    erreur: (t) => {
      bip(t, 196, 0.35, 0.12);
      bip(t + 0.13, 155.56, 0.35, 0.2);
    },
  },
  console: {
    bouge: (t) => bois(t, 880, 0.3, 0.1),
    valide: (t) => {
      bois(t, 784, 0.45);
      bois(t + 0.07, 1174.7, 0.45, 0.3);
    },
    retour: (t) => {
      bois(t, 784, 0.35);
      bois(t + 0.07, 523.25, 0.35);
    },
    page: (t) => {
      souffle(t, 0.18, 900, 2600, 0.2);
      bois(t + 0.05, 659.25, 0.3);
    },
    insere: (t) => {
      clac(t);
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => bois(t + 0.18 + i * 0.075, f, 0.45, 0.5));
    },
    erreur: (t) => {
      bois(t, 233, 0.6);
      bois(t + 0.11, 220, 0.6);
    },
  },
};

/** Plus le succès est rare, plus la petite montée est longue. */
const MONTEES = {
  bronze: [587.33, 880],
  argent: [587.33, 880, 1174.7],
  or: [587.33, 739.99, 880, 1174.7],
  platine: [587.33, 739.99, 880, 1174.7, 1480],
};

let criEnCours: AudioBufferSourceNode | null = null;

const lireCri = async (adresse: string) => {
  const reponse = await fetch(adresse);
  return reponse.ok ? reponse.arrayBuffer() : null;
};
const crisPrepares = new Map<string, ReturnType<typeof lireCri>>();

/** Lit les cris d'avance, pour qu'ils partent pile au bon moment. Remplace les précédents. */
export function preparerCris(adresses: string[]) {
  crisPrepares.clear();
  for (const adresse of adresses)
    crisPrepares.set(
      adresse,
      lireCri(adresse).catch(() => null),
    );
}

/** Le cri d'un Pokémon, lu dans un jeu du joueur. Un nouveau cri coupe le précédent. */
export async function jouerCri(adresse: string) {
  if (!actif) return;
  try {
    const lu = await (crisPrepares.get(adresse) ?? lireCri(adresse));
    if (!lu) return;
    const contexte = pret();
    const onde = await contexte.decodeAudioData(lu.slice(0));
    criEnCours?.stop();
    criEnCours = contexte.createBufferSource();
    criEnCours.buffer = onde;
    criEnCours.connect(sortie);
    criEnCours.start();
  } catch (erreur) {
    console.error("Cri :", erreur);
  }
}

/** Une note jouée par l'instrument du thème. */
const noteDuTheme = (t: number, frequence: number, force: number) =>
  ({ nuit: corde, pixel: (d: number, f: number, v: number) => bip(d, f, v, 0.16), console: bois })[theme]!(
    t,
    frequence,
    force,
  );

export type SonEchange = "rentre" | "envol" | "croise" | "rebond" | "ouvre" | "arrive" | "shiny";
const ECHANGE: Record<SonEchange, (t: number) => void> = {
  rentre: (t) => {
    souffle(t, 0.5, 5200, 500, 0.5);
    onde(t, "sine", 1400, 0.35, 0.6, 180);
    clac(t + 0.88);
  },
  envol: (t) => {
    souffle(t, 1.1, 300, 6500, 0.5);
    onde(t, "triangle", 180, 0.3, 1.2, 1600);
  },
  croise: (t) => {
    souffle(t, 2.2, 700, 2600, 0.35);
    [392, 587.33, 783.99, 587.33, 440, 659.25, 880, 659.25].forEach((f, i) =>
      noteDuTheme(t + i * 0.26, f, 0.4),
    );
  },
  rebond: (t) => bois(t, 150, 0.8, 0.14),
  ouvre: (t) => {
    clac(t);
    souffle(t + 0.08, 0.6, 600, 7000, 0.7);
    metal(t + 0.12, 0.2);
  },
  arrive: (t) =>
    [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, i) =>
      noteDuTheme(t + [0, 0.12, 0.24, 0.36, 0.56, 0.68][i], f, 0.6),
    ),
  shiny: (t) => [0, 0.09, 0.18, 0.3].forEach((d, i) => metal(t + d, 0.1 + i * 0.03)),
};

export function sonEchange(quoi: SonEchange) {
  if (!actif) return;
  try {
    ECHANGE[quoi](pret().currentTime + 0.005);
  } catch {
    /* pas de sortie audio */
  }
}

export function sonSucces(rang: keyof typeof MONTEES) {
  if (!actif) return;
  try {
    const t = pret().currentTime + 0.02;
    const montee = MONTEES[rang];
    montee.forEach((f, i) => noteDuTheme(t + i * 0.09, f, 0.8));
    // La dernière note reste en l'air.
    const fin = t + (montee.length - 1) * 0.09;
    onde(fin, "sine", montee[montee.length - 1], 0.5, 1.3);
    onde(fin, "sine", montee[montee.length - 1] * 1.5, 0.22, 1.1);
    metal(fin + 0.05, 0.12);
  } catch {
    /* pas de sortie audio */
  }
}

export function son(quoi: Son) {
  if (!actif) return;
  try {
    const t = pret().currentTime + 0.005;
    SONS[theme][quoi](t);
  } catch {
    /* pas de sortie audio */
  }
}
