// Le fil qui place les fenêtres du jeu et donne le premier plan. Ces appels font rappeler Cartouche par
// Windows avant de finir :
// lancés depuis le fil principal, ils y relancent du code au milieu de l'appel, et le programme s'arrête
// net.
const { parentPort } = require("worker_threads");
const koffi = require("koffi");
const user32 = koffi.load("user32.dll");
const gdi32 = koffi.load("gdi32.dll");
const HANDLE = "intptr_t";

const SetWindowPos = user32.func(
  `bool __stdcall SetWindowPos(${HANDLE} h, ${HANDLE} apres, int x, int y, int l, int ht, uint32_t f)`,
);

const SetWindowLongPtrW = user32.func(
  `${HANDLE} __stdcall SetWindowLongPtrW(${HANDLE} h, int i, ${HANDLE} v)`,
);
const GetWindowLongPtrW = user32.func(`${HANDLE} __stdcall GetWindowLongPtrW(${HANDLE} h, int i)`);
const SetWindowRgn = user32.func(`int __stdcall SetWindowRgn(${HANDLE} h, void* r, bool redessine)`);
const IsWindow = user32.func(`bool __stdcall IsWindow(${HANDLE} h)`);
const CreateRectRgn = gdi32.func("void* __stdcall CreateRectRgn(int x, int y, int d, int b)");
const CombineRgn = gdi32.func("int __stdcall CombineRgn(void* r, void* a, void* b, int mode)");
const DeleteObject = gdi32.func("bool __stdcall DeleteObject(void* o)");
koffi.struct("RECT_CADRE", { x: "int", y: "int", d: "int", b: "int" });
const GetWindowRect = user32.func(`bool __stdcall GetWindowRect(${HANDLE} h, _Out_ RECT_CADRE* r)`);
const GetForegroundWindow = user32.func(`${HANDLE} __stdcall GetForegroundWindow()`);

const GetWindowThreadProcessId = user32.func(
  `uint32_t __stdcall GetWindowThreadProcessId(${HANDLE} h, _Out_ uint32_t* pid)`,
);

const SetForegroundWindow = user32.func(`bool __stdcall SetForegroundWindow(${HANDLE} h)`);
const AttachThreadInput = user32.func("bool __stdcall AttachThreadInput(uint32_t a, uint32_t b, bool oui)");
const GetCurrentThreadId = koffi.load("kernel32.dll").func("uint32_t __stdcall GetCurrentThreadId()");
const MonitorFromWindow = user32.func(`${HANDLE} __stdcall MonitorFromWindow(${HANDLE} h, uint32_t f)`);
koffi.struct("ECRAN_CADRE", {
  taille: "uint32_t",
  ecran: "RECT_CADRE",
  travail: "RECT_CADRE",
  f: "uint32_t",
});
const GetMonitorInfoW = user32.func(
  `bool __stdcall GetMonitorInfoW(${HANDLE} ecran, _Inout_ ECRAN_CADRE* infos)`,
);
const PLUS_PROCHE = 2;
const STYLE = -16;
const STYLE_ETENDU = -20;
const TOUJOURS_DEVANT = 0x8;
const AU_DESSUS_DE_TOUT = -1;
const PAS_AU_DESSUS = -2;
const SANS_ACTIVER = 0x10;
const SANS_BOUGER = 0x1 | 0x2;
const SANS_ORDRE = 0x4;
const PARENT = -8;
const BORDURES = 0x00cf0000;
const POPUP = 0x80000000;
const POSE = 0x4000 | 0x20 | SANS_ACTIVER;
const OTER = 4;
const dernier = new Map(); // fenêtre → dernière région posée

/**
 * « zone » : { l, h, trou } en pixels, ou null pour tout cacher. La région donnée à Windows lui
 * appartient ensuite : on ne la libère pas.
 */
function region(zone) {
  if (!zone) return CreateRectRgn(0, 0, 0, 0);
  const x = CreateRectRgn(0, 0, zone.l, zone.h);
  if (zone.trou) {
    const t = CreateRectRgn(...zone.trou);
    CombineRgn(x, x, t, OTER);
    DeleteObject(t);
  }
  return x;
}

/**
 * Windows refuse le premier plan à un programme qui n'y est pas, sauf s'il partage l'entrée de celui
 * qui y est.
 */
function mettreDevant(fenetre) {
  SetForegroundWindow(fenetre);
  const devant = GetForegroundWindow();
  if (devant === fenetre || !devant) return;
  const fil = GetWindowThreadProcessId(devant, [0]);
  const moi = GetCurrentThreadId();
  if (!fil || fil === moi) return;
  AttachThreadInput(moi, fil, true);
  try {
    SetForegroundWindow(fenetre);
  } finally {
    AttachThreadInput(moi, fil, false);
  }
}

/** L'écran où se trouve la fenêtre, barre des tâches comprise. */
function ecranDe(fenetre) {
  const vide = { x: 0, y: 0, d: 0, b: 0 };
  const infos = { taille: koffi.sizeof("ECRAN_CADRE"), ecran: vide, travail: vide, f: 0 };
  GetMonitorInfoW(MonitorFromWindow(fenetre, PLUS_PROCHE), infos);
  return infos.ecran;
}

const auDessusDeTout = (fenetre) => !!(Number(GetWindowLongPtrW(fenetre, STYLE_ETENDU)) & TOUJOURS_DEVANT);

function programmeDe(fenetre) {
  const pid = [0];
  GetWindowThreadProcessId(fenetre, pid);
  return pid[0];
}

const actions = {
  poser({ parent, jeux, forcer }) {
    for (const { h: fenetre, cible, decoupe } of jeux) {
      if (!IsWindow(fenetre)) continue;
      let force = forcer;
      if (cible) {
        const resultat = {};
        GetWindowRect(fenetre, resultat);
        const bouge =
          resultat.x !== cible.x ||
          resultat.y !== cible.y ||
          resultat.d - resultat.x !== cible.l ||
          resultat.b - resultat.y !== cible.h;
        const style = Number(BigInt.asUintN(32, BigInt(GetWindowLongPtrW(fenetre, STYLE))));
        if (style & BORDURES) {
          SetWindowLongPtrW(fenetre, STYLE, ((style & ~BORDURES) | POPUP) >>> 0);
          force = true;
        }
        if (Number(GetWindowLongPtrW(fenetre, PARENT)) !== parent) SetWindowLongPtrW(fenetre, PARENT, parent);
        if (bouge || force) {
          const [apres, ordre] = auDessusDeTout(parent) ? [AU_DESSUS_DE_TOUT, 0] : [0, SANS_ORDRE];
          SetWindowPos(fenetre, apres, cible.x, cible.y, cible.l, cible.h, POSE | ordre);
        }
      }
      const cle = JSON.stringify(decoupe);
      if (force || cle !== dernier.get(fenetre)) {
        SetWindowRgn(fenetre, region(decoupe), true);
        dernier.set(fenetre, cle);
      }
    }
  },
  voiler({ h: fenetre }) {
    SetWindowRgn(fenetre, region(null), true);
    dernier.delete(fenetre);
  },
  /** Un jeu fermé au premier plan le laisserait à un autre programme : Cartouche le reprend avant. */
  detacher({ parent, jeux }) {
    if (jeux.includes(GetForegroundWindow())) mettreDevant(parent);
    for (const h of jeux) if (IsWindow(h)) SetWindowLongPtrW(h, PARENT, 0);
    dernier.clear();
  },
  viser: ({ h }) => mettreDevant(h),
  /**
   * Quand le jeu prend le premier plan, Chromium retire un pixel à sa fenêtre en plein écran et la barre
   * des tâches passe devant. On reste donc au-dessus d'elle, sauf si le joueur va sur un autre programme.
   */
  couvrir({ parent, programmes }) {
    const devant = GetForegroundWindow();
    if (!devant) return;
    if (!programmes.includes(programmeDe(devant))) {
      if (auDessusDeTout(parent)) SetWindowPos(parent, devant, 0, 0, 0, 0, SANS_ACTIVER | SANS_BOUGER);
      return;
    }
    const place = {};
    const { x, y, d, b } = ecranDe(parent);
    GetWindowRect(parent, place);
    if (auDessusDeTout(parent) && place.b === b) return;
    SetWindowPos(parent, AU_DESSUS_DE_TOUT, x, y, d - x, b - y, SANS_ACTIVER);
  },
  decouvrir({ parent }) {
    if (auDessusDeTout(parent)) SetWindowPos(parent, PAS_AU_DESSUS, 0, 0, 0, 0, SANS_ACTIVER | SANS_BOUGER);
  },
};

parentPort.on("message", ({ n: numero, quoi, ...x }) => {
  try {
    actions[quoi](x);
  } catch (e) {
    console.error("Fenêtres :", e.message);
  }
  parentPort.postMessage(numero);
});
