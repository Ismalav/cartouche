// Fait passer les messages du Soul Link d'un PC à l'autre par un serveur ntfy (https://ntfy.sh, libre et
// gratuit). Aucun port à ouvrir, et un message attend quelques heures un ami absent.
// Le serveur public accepte 4096 octets par message et environ 250 messages par jour.
const { relais: PUBLIC } = require("./liens.json");

const SERVEUR = process.env.CARTOUCHE_RELAIS || PUBLIC;
const SILENCE = 120000; // le serveur donne signe de vie bien plus souvent
const ATTENTE_MAX = 60000;

/** Lit un flux de lignes JSON. */
async function lignes(corps, faire) {
  const texte = new TextDecoder();
  let reste = "";
  for await (const morceau of corps) {
    reste += texte.decode(morceau, { stream: true });
    const pretes = reste.split("\n");
    reste = pretes.pop();
    for (const ligne of pretes) if (ligne.trim()) faire(JSON.parse(ligne));
  }
}

/**
 * « recevoir(texte, ancien) » : ancien est vrai pour ce qui attendait déjà. « surEtat(oui) » : la liaison
 * marche ou non. Se reconnecte tout seul.
 */
function rejoindre(sujet, { recevoir, surEtat, serveur = SERVEUR, delai = 2000 }) {
  const adresse = `${serveur}/${sujet}`;
  const fin = new AbortController();
  let dernier = "all";
  let heure = 0;
  let aEnvoyer = null;
  let envoi = null;

  /** Attend, sauf si on ferme entre-temps. */
  const patienter = (ms) =>
    new Promise((r) => {
      const oui = () => {
        clearTimeout(m);
        fin.signal.removeEventListener("abort", oui);
        r();
      };
      const m = setTimeout(oui, ms);
      fin.signal.addEventListener("abort", oui);
    });

  async function ecouter(suite, surOuvert) {
    const silence = new AbortController();
    let veille;
    const vivant = () => {
      clearTimeout(veille);
      veille = setTimeout(() => silence.abort(), SILENCE);
    };
    vivant();
    try {
      const reponse = await fetch(`${adresse}/json?${suite}since=${dernier}`, {
        signal: AbortSignal.any([fin.signal, silence.signal]),
      });
      if (!reponse.ok) throw new Error(`relais : ${reponse.status}`);
      surOuvert?.();
      await lignes(reponse.body, (x) => {
        vivant();
        // Le serveur a pu oublier où nous en étions, et tout redonner.
        if (x.event !== "message" || x.time < heure) return;
        dernier = x.id;
        heure = x.time;
        recevoir(x.message ?? "", !surOuvert);
      });
    } finally {
      clearTimeout(veille);
    }
  }

  async function boucle() {
    let attente = delai;
    let historique = false;
    while (!fin.signal.aborted) {
      try {
        if (!historique) await ecouter("poll=1&");
        historique = true;
        await ecouter("", () => {
          attente = delai;
          surEtat(true);
        });
      } catch (e) {
        if (!fin.signal.aborted) console.error("Soul Link :", e.message);
      }
      if (fin.signal.aborted) return;
      surEtat(false);
      await patienter(attente);
      attente = Math.min(attente * 2, ATTENTE_MAX);
    }
  }

  /**
   * Seul le dernier message compte : il remplace celui qui attend encore. Celui en route quand on ferme
   * part quand même.
   */
  async function vider() {
    let attente = delai;
    while (aEnvoyer !== null) {
      const texte = aEnvoyer;
      try {
        const reponse = await fetch(adresse, {
          method: "POST",
          body: texte,
          headers: { firebase: "no" },
          signal: AbortSignal.timeout(15000),
        });
        if (!reponse.ok) throw new Error(`relais : ${reponse.status}`);
        await reponse.arrayBuffer();
        if (aEnvoyer === texte) aEnvoyer = null;
        attente = delai;
      } catch (e) {
        if (fin.signal.aborted) return;
        console.error("Soul Link :", e.message);
        await patienter(attente);
        attente = Math.min(attente * 2, ATTENTE_MAX);
      }
    }
  }

  boucle();
  return {
    envoyer(texte) {
      aEnvoyer = texte;
      envoi ??= vider().finally(() => (envoi = null));
    },
    fermer: () => fin.abort(),
  };
}

module.exports = { rejoindre };
