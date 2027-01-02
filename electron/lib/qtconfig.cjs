// Écrit nos réglages dans le qt-config.ini d'Azahar (format QSettings), sans toucher au reste.
const fs = require("fs");
const { incruster } = require("./plan.cjs");
const path = require("path");

const touches = require("./touches.cjs");
const { fenetre, programme } = require("./plateforme/index.cjs");
/** Un appareil imbriqué dans un autre s'écrit avec $0 pour « : » et $1 pour « , » (param_package.cpp). */
const imbriquer = (s) => s.replaceAll(":", "$0").replaceAll(",", "$1");

const quatre = ([h, b, g, d], lent) =>
  `"down:${imbriquer(b)},engine:analog_from_button,left:${imbriquer(g)}${lent ? `,modifier:${imbriquer(lent)}` : ""},modifier_scale:0.500000,right:${imbriquer(d)},up:${imbriquer(h)}"`;

const clavier = (code) => `code:${fenetre.toucheQt(code)},engine:keyboard`;
// Manette : « maptype:all » accepte n'importe quelle manette reconnue par SDL, sans détection.
const SDL = "engine:sdl,guid:0,maptype:all,port:0";

const direction = (axe, sens) =>
  `api:controller,axis:${axe},direction:${sens},threshold:${sens === "+" ? "0.5" : "-0.5"},${SDL}`;

const stick = (x, y) => `"api:controller,axis_x:${x},axis_y:${y},deadzone:0.15,${SDL}"`;
// Bouton du navigateur -> bouton de SDL. Les gâchettes (6 et 7) sont des axes.
const VERS_SDL = [0, 1, 2, 3, 9, 10, null, null, 4, 6, 7, 8, 11, 12, 13, 14];

const bouton = (n) =>
  n === 6 || n === 7 ? direction(n - 2, "+") : `api:controller,button:${VERS_SDL[n]},${SDL}`;

// Home et Power sur F13 à F16 : absentes d'un clavier courant, donc jamais pressées par erreur.
const INERTES = {
  button_home: 16777276,
  button_power: 16777277,
  button_debug: 16777278,
  button_gpio14: 16777279,
};

function commandes(mode, choix) {
  const t = touches.completer(choix);
  const lignes = Object.entries(INERTES).map(([k, v]) => [k, `"${clavier(v)}"`]);
  const touchesClavier = t.clavier;
  if (mode === "manette") {
    const croix = t.deplacer === "croix";
    const gauche = stick(0, 1);
    const droit = stick(2, 3);
    for (const [nom, n] of Object.entries(t.manette)) lignes.push([nom, `"${bouton(n)}"`]);
    // La croix sert à marcher : la croix de la console passe alors sur le stick gauche.
    if (croix)
      [
        [1, "-"],
        [1, "+"],
        [0, "-"],
        [0, "+"],
      ].forEach((d, i) => {
        lignes[lignes.findIndex(([k]) => k === touches.CROIX[i])][1] = `"${direction(...d)}"`;
      });
    lignes.push(
      ["circle_pad", croix ? quatre([12, 13, 14, 15].map(bouton)) : t.deplacer === "droit" ? droit : gauche],
      ["c_stick", t.deplacer === "droit" ? gauche : droit],
    );
  } else {
    for (const [k, v] of Object.entries(touchesClavier))
      if (k.startsWith("button_")) lignes.push([k, `"${clavier(v)}"`]);
    lignes.push(
      [
        "circle_pad",
        quatre(
          [
            touchesClavier.pad_haut,
            touchesClavier.pad_bas,
            touchesClavier.pad_gauche,
            touchesClavier.pad_droite,
          ].map(clavier),
          clavier(touchesClavier.pad_lent),
        ),
      ],
      [
        "c_stick",
        quatre(
          [touchesClavier.c_haut, touchesClavier.c_bas, touchesClavier.c_gauche, touchesClavier.c_droite].map(
            clavier,
          ),
        ),
      ],
    );
  }
  return [
    ...lignes.map(([k, v]) => ["Controls", `profiles\\1\\${k}`, v]),
    ["Controls", "profiles\\size", "1"],
  ];
}

// Numéros des dispositions : enum LayoutOption d'Azahar.
const DISPOSITIONS = { large: 2, cote: 3, hybride: 5, unique: 1, incruste: 6 };

const SANS_BORDURES = { gauche: 0, haut: 0, l: 0, h: 0 };

/**
 * Azahar veut la place des deux écrans en pixels : elle ne vaut que pour cette taille de fenêtre. En plein
 * écran, il dessine comme si sa fenêtre avait des bordures : son image est étirée, puis décalée vers le
 * haut et la gauche. Ce qui dépasse serait perdu.
 */
function placesIncrustees({ l, h, bordures = SANS_BORDURES }) {
  const { haut, bas } = incruster(l, h - bordures.haut, 5 / 3);
  const enLargeur = (v, decalage = 0) => String(Math.round(((v + decalage) * (l - bordures.l)) / l));
  const enHauteur = (v, decalage = 0) => String(Math.round(((v + decalage) * (h - bordures.h)) / h));
  const places = (nom, zone) => [
    ["Layout", `custom_${nom}_x`, enLargeur(zone.x, bordures.gauche)],
    ["Layout", `custom_${nom}_y`, enHauteur(zone.y, bordures.haut)],
    ["Layout", `custom_${nom}_width`, enLargeur(zone.l)],
    ["Layout", `custom_${nom}_height`, enHauteur(zone.h)],
  ];
  return [...places("top", haut), ...places("bottom", bas)];
}

// Tous les raccourcis d'Azahar sont coupés, sauf ceux utiles en jeu. C'est aussi ce qui
// rend le blocage du chargement rapide fiable : Azahar n'a plus de touche pour charger.
const COUPES = [
  "Load File",
  "Load Amiibo",
  "Remove Amiibo",
  "Exit Azahar",
  "Restart Emulation",
  "Stop Emulation",
  "Configure",
  "Configure Current Application",
  "Load from Newest Non-Quicksave Slot",
  "Save to Oldest Non-Quicksave Slot",
  "Quick Load",
  "Quick Save",
  "Capture Screenshot",
  "Multiplayer Browse Public Rooms",
  "Multiplayer Create Room",
  "Multiplayer Direct Connect to Room",
  "Multiplayer Leave Room",
  "Multiplayer Show Current Room",
  "Toggle Filter Bar",
  "Toggle Status Bar",
  "Toggle Per-Application Speed",
  "Toggle Custom Textures",
  "Rotate Screens Upright",
  "Exit Fullscreen",
  "Fullscreen",
  "Toggle 3D",
  "Increase 3D Factor",
  "Decrease 3D Factor",
];

const GARDES = {
  "Continue/Pause Emulation": "F4",
  "Swap Screens": "F7",
  // Touches absentes des claviers : Cartouche les envoie directement à la fenêtre d'Azahar.
  "Audio Mute/Unmute": fenetre.reservee(17)[2],
  "Audio Volume Up": fenetre.reservee(18)[2],
  "Audio Volume Down": fenetre.reservee(24)[2],
  "Enable Turbo": fenetre.reservee(19)[2],
  "Disable Turbo": fenetre.reservee(20)[2],
  "Increase Speed Limit": fenetre.reservee(21)[2],
  "Decrease Speed Limit": fenetre.reservee(22)[2],
  "Toggle Screen Layout": fenetre.reservee(23)[2],
};

const echappe = (s) =>
  s
    .split("/")
    .map((x) =>
      encodeURIComponent(x).replace(/[()!'*~]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase()),
    )
    .join("\\");

/** Ce que gagne un appui sur la touche de volume d'Azahar. */
const palier = (volume) => (volume < 6 ? 1 : volume < 30 ? 2 : 5);

/** Le nombre d'appuis pour aller de zéro au plus près du volume voulu, de 0 à 100. */
function appuisPour(voulu) {
  let volume = 0;
  let appuis = 0;
  while (volume + palier(volume) / 2 <= voulu && volume < 100) {
    volume += palier(volume);
    appuis++;
  }
  return appuis;
}

// Numéros d'Azahar : enum TextureFilter et AntiAliasing (src/common/settings.h).
const FILTRES = { aucun: 0, bicubique: 2, scaleforce: 3, xbrz: 4, mmpx: 5 };
const CONTOURS = { 0: 0, 2: 1, 4: 2, 8: 3 };

function imposes({
  son = true,
  volume = 45,
  disposition = "large",
  fond = [0.05, 0.03, 0.1],
  carte = { rendu: "vulkan", numero: 0 },
  nettete = 4,
  filtre = "aucun",
  contours = 0,
  langue = "fr",
  surface = { l: 1920, h: 1080 },
} = {}) {
  const valeurs = [
    // Volume à zéro au départ si le son est coupé : pas un bruit, même pendant le chargement.
    ["Audio", "volume", son && !process.env.CARTOUCHE_MUET ? String(volume / 100) : "0"],
    // En accéléré, la musique garde sa hauteur au lieu de monter dans les aigus.
    ["Audio", "enable_audio_stretching", "true"],
    // Vulkan : en plein écran, le rendu OpenGL d'Azahar décale l'image de 39 px sur carte AMD.
    ["Renderer", "graphics_api", carte.rendu === "opengl" ? "1" : "2"],
    ["Renderer", "physical_device", String(carte.numero)],
    ["Renderer", "resolution_factor", String(nettete)],
    ["Renderer", "texture_filter", String(FILTRES[filtre] ?? 0)],
    ["Renderer", "antialiasing", String(CONTOURS[contours] ?? 0)],
    // Les effets se préparent en arrière-plan : sinon le jeu se fige jusqu'à 0,8 s à chaque nouvel
    // effet, surtout au début d'un combat.
    ["Renderer", "async_shader_compilation", "true"],
    // Un rien au-dessus de 100 : Azahar choisit alors, dès le départ, un affichage qui n'attend pas l'écran.
    // Sinon la vitesse resterait bloquée à la fréquence de l'écran, x1 sur un écran de 60 Hz.
    ["Renderer", "frame_limit", "100.01"],
    ["Renderer", "turbo_limit", "200"],
    ["Layout", "layout_option", String(DISPOSITIONS[disposition] ?? 2)],
    ["Layout", "large_screen_proportion", "2.25"],
    ["Layout", "swap_screen", "false"],
    ["Layout", "screen_gap", "4"],
    ["Layout", "layouts_to_cycle", Object.values(DISPOSITIONS).join(", ")],
    ...placesIncrustees(surface),
    ["Renderer", "bg_red", String(fond[0])],
    ["Renderer", "bg_green", String(fond[1])],
    ["Renderer", "bg_blue", String(fond[2])],
    ["Debugging", "enable_rpc_server", "true"],
    ["Miscellaneous", "check_for_update_on_start", "false"],
    ["UI", "enable_discord_presence", "false"],
    ["UI", "confirmClose", "false"],
    ["UI", "saveStateWarning", "false"],
    ["UI", "firstStart", "false"],
    ["UI", "Paths\\language", langue === "fr" ? "fr_Latn_FR" : "en"],
  ];
  // Le plein écran de macOS mettrait le jeu dans un bureau à part.
  if (!programme.pleinEcranAzahar) valeurs.push(["UI", "fullscreen", "false"]);
  const raccourci = (n, v) => valeurs.push(["UI", `Shortcuts\\Main%20Window\\${echappe(n)}\\KeySeq`, v]);
  COUPES.forEach((n) => raccourci(n, ""));
  Object.entries(GARDES).forEach(([n, v]) => raccourci(n, v));
  return valeurs;
}

/** Réglages de départ, que l'utilisateur peut ensuite changer dans Azahar. */
function departs() {
  return [
    ["UI", "fullscreen", process.env.CARTOUCHE_FENETRE ? "false" : "true"],
    ["UI", "hideInactiveMouse", "true"],
    ["UI", "showStatusBar", "false"],
  ];
}

function appliquer(texte, valeurs) {
  const sections = new Map();
  let nom = "";
  for (const ligne of texte.split(/\r?\n/)) {
    const entete = ligne.match(/^\[(.+)\]$/);
    if (entete) {
      nom = entete[1];
      if (!sections.has(nom)) sections.set(nom, new Map());
      continue;
    }
    const i = ligne.indexOf("=");
    if (i > 0) {
      if (!sections.has(nom)) sections.set(nom, new Map());
      sections.get(nom).set(ligne.slice(0, i), ligne.slice(i + 1));
    }
  }
  for (const [section, cle, valeur] of valeurs) {
    if (!sections.has(section)) sections.set(section, new Map());
    // Sans « default=false », Azahar ignore la valeur et reprend la sienne.
    if (!cle.endsWith("\\size")) sections.get(section).set(`${cle}\\default`, "false");
    sections.get(section).set(cle, valeur);
  }
  return (
    [...sections].map(([s, m]) => `[${s}]\n` + [...m].map(([k, v]) => `${k}=${v}`).join("\n")).join("\n\n") +
    "\n"
  );
}

function preparer(fichier, modele, choix = {}) {
  fs.mkdirSync(path.dirname(fichier), { recursive: true });
  const source = [fichier, modele].find((f) => f && fs.existsSync(f));
  const texte = source ? fs.readFileSync(source, "utf8") : "";
  fs.writeFileSync(
    fichier,
    appliquer(texte, [
      ...(source ? [] : departs()),
      ...commandes(choix.commandes || "clavier", choix.touches),
      ...imposes(choix),
    ]),
  );
}

module.exports = {
  appuisPour,
  FILTRES,
  CONTOURS,
  preparer,
  appliquer,
  imposes,
  departs,
  commandes,
  DISPOSITIONS,
};
