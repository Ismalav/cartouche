// Lit par SDL les manettes qui ne sont pas des Xbox : PlayStation, Nintendo, 8BitDo et les autres. SDL en
// connaît bien plus que le navigateur, et les voit même si aucun bouton n'a été pressé dans la page.
const path = require("path");
const koffi = require("koffi");

const bibliotheque = path
  .join(__dirname, "..", "..", "..", "SDL3.dll")
  .replace("app.asar" + path.sep, "app.asar.unpacked" + path.sep);

const INIT_GAMEPAD = 0x2000;
/** Bouton de SDL pour chaque bouton de la disposition « standard », par position. Les gâchettes sont des axes. */
const BOUTONS = [0, 1, 2, 3, 9, 10, null, null, 4, 6, 7, 8, 11, 12, 13, 14];
const GACHETTES = { 6: 4, 7: 5 };
const STICKS = [0, 1, 2, 3];
const SEUIL_GACHETTE = 8000;
const TYPES_XBOX = new Set([2, 3]);

const REGLAGES = {
  SDL_JOYSTICK_ALLOW_BACKGROUND_EVENTS: "1",
  // Les manettes Xbox sont déjà lues par manette.cjs.
  SDL_XINPUT_ENABLED: "0",
  SDL_JOYSTICK_RAWINPUT: "0",
  SDL_JOYSTICK_WGI: "0",
  SDL_JOYSTICK_HIDAPI_XBOX: "0",
  // Ne change pas le mode d'une manette PlayStation en Bluetooth : d'autres programmes la lisent aussi.
  SDL_JOYSTICK_ENHANCED_REPORTS: "0",
  SDL_NO_SIGNAL_HANDLERS: "1",
};

function ouvrir(fichier = bibliotheque) {
  const dll = koffi.load(fichier);
  const sdl = {
    regler: dll.func("bool SDL_SetHint(const char* nom, const char* valeur)"),
    demarrer: dll.func("bool SDL_InitSubSystem(uint32_t quoi)"),
    liste: dll.func("void* SDL_GetGamepads(_Out_ int* nombre)"),
    liberer: dll.func("void SDL_free(void* p)"),
    nom: dll.func("const char* SDL_GetGamepadNameForID(uint32_t id)"),
    chemin: dll.func("const char* SDL_GetGamepadPathForID(uint32_t id)"),
    fabricant: dll.func("uint16_t SDL_GetGamepadVendorForID(uint32_t id)"),
    type: dll.func("int SDL_GetRealGamepadTypeForID(uint32_t id)"),
    ouvrir: dll.func("void* SDL_OpenGamepad(uint32_t id)"),
    fermer: dll.func("void SDL_CloseGamepad(void* manette)"),
    branchee: dll.func("bool SDL_GamepadConnected(void* manette)"),
    actualiser: dll.func("void SDL_UpdateGamepads()"),
    bouton: dll.func("bool SDL_GetGamepadButton(void* manette, int bouton)"),
    axe: dll.func("int16_t SDL_GetGamepadAxis(void* manette, int axe)"),
  };
  for (const [nom, valeur] of Object.entries(REGLAGES)) sdl.regler(nom, valeur);
  return sdl.demarrer(INIT_GAMEPAD) ? sdl : null;
}

function identifiants(sdl) {
  const nombre = [0];
  const adresse = sdl.liste(nombre);
  if (!adresse) return [];
  const trouves = nombre[0] ? [...koffi.decode(adresse, koffi.array("uint32_t", nombre[0]))] : [];
  sdl.liberer(adresse);
  return trouves;
}

/** Windows met « IG_ » dans le chemin de tout ce qui se fait passer pour une manette Xbox. */
const estXbox = (sdl, id) => TYPES_XBOX.has(sdl.type(id)) || /IG_/i.test(sdl.chemin(id) ?? "");

/** Le nom, avec le fabricant écrit comme le fait le navigateur : c'est lui qui donne la marque. */
const nommer = (sdl, id) =>
  `${sdl.nom(id) ?? "Manette"} (Vendor: ${sdl.fabricant(id).toString(16).padStart(4, "0")})`;

const traduire = (sdl, manette) => ({
  boutons: BOUTONS.map((bouton, i) =>
    bouton === null ? sdl.axe(manette, GACHETTES[i]) > SEUIL_GACHETTE : sdl.bouton(manette, bouton),
  ),
  axes: STICKS.map((axe) => Math.max(-1, sdl.axe(manette, axe) / 32767)),
});

/** Ouvre les manettes arrivées, et oublie celles qui sont parties. */
function tenirAJour(sdl, ouvertes) {
  for (const [id, { manette }] of ouvertes)
    if (!sdl.branchee(manette)) {
      sdl.fermer(manette);
      ouvertes.delete(id);
    }
  for (const id of identifiants(sdl)) {
    if (ouvertes.has(id) || estXbox(sdl, id)) continue;
    const manette = sdl.ouvrir(id);
    if (manette) ouvertes.set(id, { manette, nom: nommer(sdl, id) });
  }
}

/** Celle qui sert l'emporte. Sinon, la dernière montrée. */
function choisir(lues, derniere) {
  return (
    lues.find(({ boutons }) => boutons.includes(true)) ??
    lues.find(({ id }) => id === derniere) ??
    lues[0] ??
    null
  );
}

/** Appelle « dire » à chaque lecture, avec la manette ou null. Mêmes règles que dans manette.cjs. */
function suivre(dire, vite) {
  let sdl = null;
  try {
    sdl = ouvrir();
  } catch (erreur) {
    console.error("SDL :", erreur.message);
  }
  if (!sdl) return;
  const ouvertes = new Map();
  let derniere = null;
  const tour = () => {
    sdl.actualiser();
    tenirAJour(sdl, ouvertes);
    const lues = [...ouvertes.values()].map(({ manette, nom }) => ({ id: nom, ...traduire(sdl, manette) }));
    const choisie = choisir(lues, derniere);
    derniere = choisie?.id ?? null;
    dire(choisie);
    setTimeout(tour, !ouvertes.size ? 1000 : vite() ? 8 : 250);
  };
  tour();
}

module.exports = { suivre, ouvrir, identifiants, traduire, nommer, estXbox };
