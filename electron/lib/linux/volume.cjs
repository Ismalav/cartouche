// Volume d'un programme sous Linux, par PulseAudio. PipeWire, qui l'a remplacé presque partout, répond aux
// mêmes appels.
const koffi = require("koffi");

let pa = null;
let lien = null; // { boucle, contexte }

/** Le début des descriptions de PulseAudio : la suite ne sert pas ici. */
function charger() {
  const lib = koffi.load("libpulse.so.0");
  koffi.struct("PA_FORMAT", { genre: "int", cadence: "uint32_t", voies: "uint8_t" });
  koffi.struct("PA_PLACES", { voies: "uint8_t", places: koffi.array("int", 32) });
  koffi.struct("PA_NIVEAUX", { voies: "uint8_t", niveaux: koffi.array("uint32_t", 32) });
  koffi.struct("PA_SON", {
    numero: "uint32_t",
    nom: "const char*",
    module: "uint32_t",
    client: "uint32_t",
    sortie: "uint32_t",
    format: "PA_FORMAT",
    places: "PA_PLACES",
    volume: "PA_NIVEAUX",
    avance: "uint64_t",
    retard: "uint64_t",
    methode: "const char*",
    pilote: "const char*",
    muet: "int",
    details: "void*",
  });
  koffi.struct("PA_SERVEUR", {
    joueur: "const char*",
    machine: "const char*",
    version: "const char*",
    nom: "const char*",
    format: "PA_FORMAT",
    sortie: "const char*",
  });
  koffi.struct("PA_CLIENT", {
    numero: "uint32_t",
    nom: "const char*",
    module: "uint32_t",
    pilote: "const char*",
    details: "void*",
  });
  const surClient = koffi.pointer(koffi.proto("void PaSurClient(void* c, PA_CLIENT* p, int fin, void* x)"));
  const surSon = koffi.pointer(koffi.proto("void PaSurSon(void* c, PA_SON* son, int fin, void* x)"));
  const surServeur = koffi.pointer(koffi.proto("void PaSurServeur(void* c, PA_SERVEUR* s, void* x)"));
  return {
    boucle: lib.func("void* pa_mainloop_new()"),
    outils: lib.func("void* pa_mainloop_get_api(void* boucle)"),
    tourner: lib.func("int pa_mainloop_iterate(void* boucle, int attendre, void* retour)"),
    liberer: lib.func("void pa_mainloop_free(void* boucle)"),
    contexte: lib.func("void* pa_context_new(void* outils, const char* nom)"),
    connecter: lib.func("int pa_context_connect(void* c, const char* serveur, int options, void* outils)"),
    etat: lib.func("int pa_context_get_state(void* c)"),
    quitter: lib.func("void pa_context_unref(void* c)"),
    sons: lib.func("pa_context_get_sink_input_info_list", "void*", ["void*", surSon, "void*"]),
    clients: lib.func("pa_context_get_client_info_list", "void*", ["void*", surClient, "void*"]),
    serveur: lib.func("pa_context_get_server_info", "void*", ["void*", surServeur, "void*"]),
    regler: lib.func(
      "void* pa_context_set_sink_input_volume(void* c, uint32_t numero, PA_NIVEAUX* v, void* f, void* x)",
    ),
    taire: lib.func(
      "void* pa_context_set_sink_input_mute(void* c, uint32_t numero, int muet, void* f, void* x)",
    ),
    detail: lib.func("const char* pa_proplist_gets(void* details, const char* cle)"),
    depuis: lib.func("uint32_t pa_sw_volume_from_linear(double v)"),
    fini: lib.func("int pa_operation_get_state(void* o)"),
    oublier: lib.func("void pa_operation_unref(void* o)"),
  };
}

const EN_COURS = 0;
const PRET = 4;
const SANS_LANCER = 1; // ne pas démarrer un serveur de son s'il n'y en a pas
const PATIENCE = 300;

const dormir = () => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1);

/** Fait tourner la boucle jusqu'à la réponse. Faux si le serveur de son ne répond pas. */
function jusqua(boucle, fini) {
  const limite = Date.now() + PATIENCE;
  while (!fini()) {
    if (Date.now() > limite) return false;
    const suite = pa.tourner(boucle, 0, null);
    if (suite < 0) return false;
    if (!suite) dormir();
  }
  return true;
}

function fermer() {
  if (!lien) return;
  pa.quitter(lien.contexte);
  pa.liberer(lien.boucle);
  lien = null;
}

function ouvrir() {
  pa ??= charger();
  if (lien) {
    pa.tourner(lien.boucle, 0, null);
    if (pa.etat(lien.contexte) === PRET) return lien;
    fermer();
  }
  const boucle = pa.boucle();
  const contexte = pa.contexte(pa.outils(boucle), "Cartouche");
  lien = { boucle, contexte };
  pa.connecter(contexte, null, SANS_LANCER, null);
  if (!jusqua(boucle, () => pa.etat(contexte) >= PRET) || pa.etat(contexte) !== PRET) {
    fermer();
    throw new Error("Son : aucun serveur");
  }
  return lien;
}

function attendre(demande) {
  if (!demande) return false;
  const bien = jusqua(lien.boucle, () => pa.fini(demande) !== EN_COURS);
  pa.oublier(demande);
  return bien;
}

/** Ce que joue un programme : [{ numero, voies }]. Son numéro est sur le client, pas toujours sur le son. */
function sonsDe(pid) {
  const { contexte } = ouvrir();
  const siens = new Set();
  const trouves = [];
  const estLui = ({ details }) => Number(pa.detail(details, "application.process.id")) === pid;
  const noterClient = (_c, adresse, fin) => {
    const client = !fin && adresse && koffi.decode(adresse, "PA_CLIENT");
    if (client && estLui(client)) siens.add(client.numero);
  };
  const noterSon = (_c, adresse, fin) => {
    const son = !fin && adresse && koffi.decode(adresse, "PA_SON");
    if (son && (siens.has(son.client) || estLui(son)))
      trouves.push({ numero: son.numero, voies: son.volume.voies });
  };
  attendre(pa.clients(contexte, noterClient, null));
  attendre(pa.sons(contexte, noterSon, null));
  return trouves;
}

/** « niveau » de 0 à 1. Rend vrai si le programme a bien une sortie de son à régler. */
function regler(pid, niveau, muet) {
  if (process.env.CARTOUCHE_MUET) muet = true; // pendant les essais, rien ne remet le son
  try {
    const sons = sonsDe(pid);
    for (const { numero, voies } of sons) {
      const niveaux = Array(32).fill(pa.depuis(niveau));
      attendre(pa.regler(lien.contexte, numero, { voies, niveaux }, null, null));
      attendre(pa.taire(lien.contexte, numero, muet ? 1 : 0, null, null));
    }
    return sons.length > 0;
  } catch (e) {
    console.error(e.message);
    return false;
  }
}

/** Le nom de l'appareil qui joue le son, ou une chaîne vide. */
async function nomSortie() {
  let nom = "";
  try {
    const { contexte } = ouvrir();
    const noter = (_c, adresse) => {
      if (adresse) nom = koffi.decode(adresse, "PA_SERVEUR").sortie ?? "";
    };
    attendre(pa.serveur(contexte, noter, null));
  } catch (e) {
    console.error(e.message);
  }
  return nom.replaceAll("_", " ");
}

/** Branchée, une manette PlayStation devient souvent la sortie de son : le jeu paraît alors muet. */
const surManette = async () => /dualsense|dualshock|wireless controller/i.test(await nomSortie());

module.exports = { regler, nomSortie, surManette };
