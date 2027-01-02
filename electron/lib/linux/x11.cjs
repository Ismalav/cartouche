// Les fenêtres de Linux, par le protocole X11 (Wayland en a une version, XWayland). libxcb est déjà là :
// Electron en a besoin. Contrairement à libX11, une fenêtre fermée entre-temps n'y arrête pas le
// programme : la réponse est seulement vide.
const koffi = require("koffi");
const xcb = koffi.load("libxcb.so.1");

koffi.struct("BILLET", { numero: "uint32_t" });
koffi.struct("ECRANS_X", { premier: "void*", reste: "int", rang: "int" });
// Electron a sa propre gestion de la mémoire : ce « free » est celui du programme, pas celui du système.
const liberer = koffi.load(null).func("void free(void* p)");
const connecter = xcb.func("void* xcb_connect(const char* nom, int* ecran)");
const enPanne = xcb.func("int xcb_connection_has_error(void* c)");
const infos = xcb.func("void* xcb_get_setup(void* c)");
const ecrans = xcb.func("ECRANS_X xcb_setup_roots_iterator(void* infos)");
const vider = xcb.func("int xcb_flush(void* c)");
const evenement = xcb.func("void* xcb_poll_for_event(void* c)");

/** Une question à X11 : « reste » est la taille de la réponse après ses 32 premiers octets. */
function question(nom, parametres) {
  const demander = xcb.func(`BILLET xcb_${nom}(void* c${parametres && ", " + parametres})`);
  const repondre = xcb.func(`void* xcb_${nom}_reply(void* c, BILLET b, void* erreur)`);
  return (...args) => {
    const recue = repondre(lien(), demander(lien(), ...args), null);
    if (!recue) return null;
    try {
      const tete = Buffer.from(koffi.decode(recue, "uint8_t", 32));
      const reste = tete.readUInt32LE(4) * 4;
      return reste ? Buffer.from(koffi.decode(recue, "uint8_t", 32 + reste)) : tete;
    } finally {
      liberer(recue);
    }
  };
}

const ordre = (nom, parametres) => {
  const envoyer = xcb.func(`BILLET xcb_${nom}(void* c, ${parametres})`);
  return (...args) => {
    envoyer(lien(), ...args);
    vider(lien());
    // Les erreurs arrivent ici : une fenêtre qui vient de se fermer n'est pas une panne.
    for (let e; (e = evenement(lien()));) liberer(e);
  };
};

let connexion = null;
let racine = 0;
let codes = null; // les touches du clavier, par signe

function lien() {
  if (connexion) return connexion;
  const c = connecter(null, null);
  if (enPanne(c)) throw new Error("Aucun écran X11");
  racine = koffi.decode(ecrans(infos(c)).premier, "uint32_t");
  return (connexion = c);
}

const laRacine = () => lien() && racine;

const demanderAtome = question("intern_atom", "uint8_t seulement, uint16_t taille, const char* nom");
const atomes = new Map();
function atome(nom) {
  if (!atomes.has(nom)) atomes.set(nom, demanderAtome(0, Buffer.byteLength(nom), nom).readUInt32LE(8));
  return atomes.get(nom);
}

const lirePropriete = question(
  "get_property",
  "uint8_t effacer, uint32_t f, uint32_t propriete, uint32_t type, uint32_t debut, uint32_t taille",
);
function propriete(fenetre, nom) {
  const lue = lirePropriete(0, fenetre, atome(nom), 0, 0, 4096);
  return lue ? lue.subarray(32, 32 + lue.readUInt32LE(16) * (lue[1] / 8)) : Buffer.alloc(0);
}
const nombre = (octets) => (octets.length >= 4 ? octets.readUInt32LE(0) : 0);

const famille = question("query_tree", "uint32_t f");
/** « parent » : 0 si la fenêtre n'existe plus. */
function parente(fenetre) {
  const lue = famille(fenetre);
  if (!lue) return { parent: 0, enfants: [] };
  return {
    parent: lue.readUInt32LE(12),
    enfants: Array.from({ length: lue.readUInt16LE(16) }, (_, i) => lue.readUInt32LE(32 + i * 4)),
  };
}

const mesurer = question("get_geometry", "uint32_t f");
function place(fenetre) {
  const lue = mesurer(fenetre);
  if (!lue) return null;
  return { x: lue.readInt16LE(12), y: lue.readInt16LE(14), l: lue.readUInt16LE(16), h: lue.readUInt16LE(18) };
}

const etatDe = question("get_window_attributes", "uint32_t f");
const VISIBLE = 2;
const affichee = (fenetre) => etatDe(fenetre)?.[26] === VISIBLE;

const pointeur = question("query_pointer", "uint32_t f");
const boutonsTenus = () => pointeur(laRacine())?.readUInt16LE(24) ?? 0;

const foyer = question("get_input_focus", "");
const enSaisie = () => foyer()?.readUInt32LE(8) ?? 0;

const photo = question(
  "get_image",
  "uint8_t format, uint32_t f, int16_t x, int16_t y, uint16_t l, uint16_t h, uint32_t plans",
);
const image = (fenetre, { l, h }) => photo(2, fenetre, 0, 0, l, h, 0xffffffff)?.subarray(32) ?? null;

const configurer = ordre("configure_window", "uint32_t f, uint16_t quoi, uint32_t* valeurs");
const [X, Y, L, H, ORDRE] = [1, 2, 4, 8, 64];
/** Pose la fenêtre à sa place, devant ses voisines. */
const poser = (fenetre, { x, y, l, h }) =>
  configurer(fenetre, X | Y | L | H | ORDRE, new Uint32Array([x, y, l, h, 0]));

koffi.struct("MORCEAU", { base: "uint8_t*", taille: "size_t" });
koffi.struct("DEMANDE", { nombre: "size_t", extension: "void*", code: "uint8_t", muette: "uint8_t" });
const envoyerBrut = xcb.func(
  "uint32_t xcb_send_request(void* c, int options, MORCEAU* morceaux, DEMANDE* demande)",
);
const chercher = question("query_extension", "uint16_t taille, const char* nom");
let formes = null; // le numéro de l'extension « SHAPE », ou 0

/**
 * Ne garde d'une fenêtre que ces rectangles : [[x, y, l, h], …]. Le reste laisse voir et cliquer ce qui
 * est dessous. Écrit à la main : la bibliothèque de cette extension n'est pas toujours installée.
 */
function decouper(fenetre, rectangles) {
  if (formes === null) {
    const lue = chercher(5, "SHAPE");
    formes = lue?.[8] ? lue[9] : 0;
  }
  if (!formes) return;
  const message = Buffer.alloc(16 + rectangles.length * 8);
  message[0] = formes;
  message[1] = 1; // des rectangles, à la place de la forme d'avant
  message.writeUInt32LE(fenetre, 8);
  rectangles.forEach(([x, y, l, h], i) => {
    message.writeInt16LE(x, 16 + i * 8);
    message.writeInt16LE(y, 18 + i * 8);
    message.writeUInt16LE(l, 20 + i * 8);
    message.writeUInt16LE(h, 22 + i * 8);
  });
  // xcb se réserve deux morceaux devant celui qu'on lui donne.
  const vide = { base: null, taille: 0 };
  const morceaux = koffi.alloc("MORCEAU", 3);
  koffi.encode(morceaux, koffi.array("MORCEAU", 3), [vide, vide, { base: message, taille: message.length }]);
  const suivant = koffi.address(morceaux) + BigInt(2 * koffi.sizeof("MORCEAU"));
  envoyerBrut(lien(), 0, suivant, { nombre: 1, extension: null, code: formes, muette: 1 });
  vider(lien());
  koffi.free(morceaux);
}

const adopter = ordre("reparent_window", "uint32_t f, uint32_t parent, int16_t x, int16_t y");
const montrer = ordre("map_window", "uint32_t f");
const cacher = ordre("unmap_window", "uint32_t f");
const regler = ordre("change_window_attributes", "uint32_t f, uint32_t quoi, uint32_t* valeurs");
const HORS_DU_BUREAU = 0x200;
/** Le bureau ne s'occupera plus de cette fenêtre : ni bordure, ni place imposée. */
const horsDuBureau = (fenetre) => regler(fenetre, HORS_DU_BUREAU, new Uint32Array([1]));
const donnerSaisie = ordre("set_input_focus", "uint8_t retour, uint32_t f, uint32_t instant");
const viser = (fenetre) => donnerSaisie(2, fenetre, 0);
const envoyer = ordre("send_event", "uint8_t monte, uint32_t f, uint32_t masque, const uint8_t* message");

const plan = question("get_keyboard_mapping", "uint8_t premier, uint8_t nombre");
/** Le numéro de la touche qui donne ce signe (« keysym »), ou null si le clavier n'en a pas. */
function codeDuSigne(signe) {
  if (!codes) {
    const [premier, dernier] = koffi.decode(infos(lien()), 34, "uint8_t", 2);
    const lu = plan(premier, dernier - premier + 1);
    const parTouche = lu[1];
    codes = new Map();
    // Le signe obtenu sans Maj passe avant les autres.
    for (let rang = 0; rang < parTouche; rang++)
      for (let i = 0; i <= dernier - premier; i++) {
        const s = lu.readUInt32LE(32 + (i * parTouche + rang) * 4);
        if (s && !codes.has(s)) codes.set(s, premier + i);
      }
  }
  return codes.get(signe) ?? null;
}

/** Un appui adressé à une seule fenêtre, sans passer par le clavier. « etat » : Maj, Ctrl… */
function touche(fenetre, code, bas, etat = 0) {
  const message = Buffer.alloc(32);
  message[0] = bas ? 2 : 3;
  message[1] = code;
  message.writeUInt32LE(laRacine(), 8);
  message.writeUInt32LE(fenetre, 12);
  message.writeUInt16LE(etat, 28);
  message[30] = 1;
  envoyer(0, fenetre, bas ? 1 : 2, message);
}

/** Demande au bureau de passer une fenêtre devant les autres. */
function activer(fenetre) {
  const message = Buffer.alloc(32);
  message[0] = 33;
  message[1] = 32;
  message.writeUInt32LE(fenetre, 4);
  message.writeUInt32LE(atome("_NET_ACTIVE_WINDOW"), 8);
  message.writeUInt32LE(2, 12);
  envoyer(0, laRacine(), 0x180000, message);
}

/** Demande à une fenêtre de se fermer, comme sa croix. */
function fermer(fenetre) {
  const message = Buffer.alloc(32);
  message[0] = 33;
  message[1] = 32;
  message.writeUInt32LE(fenetre, 4);
  message.writeUInt32LE(atome("WM_PROTOCOLS"), 8);
  message.writeUInt32LE(atome("WM_DELETE_WINDOW"), 12);
  envoyer(0, fenetre, 0, message);
}

module.exports = {
  laRacine,
  propriete,
  nombre,
  parente,
  place,
  affichee,
  boutonsTenus,
  enSaisie,
  image,
  poser,
  decouper,
  adopter,
  montrer,
  cacher,
  viser,
  liberer: horsDuBureau,
  activer,
  codeDuSigne,
  touche,
  fermer,
};
