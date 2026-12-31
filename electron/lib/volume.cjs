// Volume d'un programme dans le mélangeur de Windows : melonDS n'a pas de touche pour couper le son.
if (process.platform === "darwin") {
  module.exports = require("./mac/volume.cjs");
  return;
}
const { execFile } = require("child_process");
const koffi = require("koffi");
const ole = koffi.load("ole32.dll");
const CoInitializeEx = ole.func("int __stdcall CoInitializeEx(void* r, uint32_t m)");

const CoCreateInstance = ole.func(
  "int __stdcall CoCreateInstance(uint8_t* c, void* o, uint32_t ctx, uint8_t* i, _Out_ void** p)",
);

const CoTaskMemFree = ole.func("void __stdcall CoTaskMemFree(void* p)");

const guid = (s) => {
  const [a, b, c, d, e] = s.split("-");
  const octets = Buffer.alloc(16);
  octets.writeUInt32LE(parseInt(a, 16), 0);
  octets.writeUInt16LE(parseInt(b, 16), 4);
  octets.writeUInt16LE(parseInt(c, 16), 6);
  Buffer.from(d + e, "hex").copy(octets, 8);
  return octets;
};

const ENUM = guid("bcde0395-e52f-467c-8e3d-c4579291692e");
const I_ENUM = guid("a95664d2-9614-4f35-a746-de8db63617e6");
const I_GESTION = guid("77aa99a0-1bd6-484f-8bc7-2c654c9a9b6f");
const I_SESSION = guid("bfb7ff88-7239-4fc9-8fa2-07c950be9c6d");
const I_VOLUME = guid("87ce5498-68d6-44e5-9215-6da47ef883d8");

const PLACES = {
  un: koffi.proto("int __stdcall ComObjet(void* t, _Out_ void** r)"),
  demander: koffi.proto("int __stdcall ComDemander(void* t, uint8_t* i, _Out_ void** r)"),
  rendre: koffi.proto("uint32_t __stdcall ComRendre(void* t)"),
  sortie: koffi.proto("int __stdcall ComSortie(void* t, int sens, int role, _Out_ void** r)"),
  activer: koffi.proto(
    "int __stdcall ComActiver(void* t, uint8_t* i, uint32_t ctx, void* p, _Out_ void** r)",
  ),
  nombre: koffi.proto("int __stdcall ComNombre(void* t, _Out_ int* n)"),
  prendre: koffi.proto("int __stdcall ComPrendre(void* t, int i, _Out_ void** r)"),
  pid: koffi.proto("int __stdcall ComPid(void* t, _Out_ uint32_t* n)"),
  niveau: koffi.proto("int __stdcall ComNiveau(void* t, float v, void* c)"),
  muet: koffi.proto("int __stdcall ComMuet(void* t, bool v, void* c)"),
};

/** Appelle la fonction n° i d'un objet de Windows. */
function appeler(objet, i, proto, ...args) {
  const table = koffi.decode(objet, "void*");
  const f = koffi.decode(table, i * 8, "void*");
  return koffi.call(f, proto, objet, ...args);
}

function sortie(objet, i, proto, ...args) {
  const recu = [null];
  const e = appeler(objet, i, proto, ...args, recu);
  if (e < 0 || recu[0] === null) throw new Error("Son : " + (e >>> 0).toString(16));
  return recu[0];
}

const rendre = (o) => appeler(o, 2, PLACES.rendre);

/** « niveau » de 0 à 1. Rend vrai si le programme a bien une sortie de son à régler. */
function regler(pid, niveau, muet) {
  if (process.env.CARTOUCHE_MUET) muet = true; // pendant les essais, rien ne remet le son
  const pile = [];
  const garder = (objet) => {
    pile.push(objet);
    return objet;
  };
  try {
    CoInitializeEx(null, 2);
    const recu = [null];
    if (CoCreateInstance(ENUM, null, 23, I_ENUM, recu) < 0) return false;
    const enumerateur = garder(recu[0]);
    const liste = garder(
      sortie(
        garder(
          sortie(garder(sortie(enumerateur, 4, PLACES.sortie, 0, 0)), 3, PLACES.activer, I_GESTION, 23, null),
        ),
        5,
        PLACES.un,
      ),
    );
    const nombre = [0];
    appeler(liste, 3, PLACES.nombre, nombre);
    let trouve = false;
    for (let i = 0; i < nombre[0]; i++) {
      const controle = garder(sortie(liste, 4, PLACES.prendre, i));
      const proprietaire = [0];
      appeler(garder(sortie(controle, 0, PLACES.demander, I_SESSION)), 14, PLACES.pid, proprietaire);
      if (proprietaire[0] !== pid) continue;
      const vol = garder(sortie(controle, 0, PLACES.demander, I_VOLUME));
      appeler(vol, 3, PLACES.niveau, niveau, null);
      appeler(vol, 5, PLACES.muet, muet, null);
      trouve = true;
    }
    return trouve;
  } catch (e) {
    console.error(e.message);
    return false;
  } finally {
    for (const objet of pile.reverse())
      try {
        rendre(objet);
      } catch {}
  }
}

/** Le nom de l'appareil qui joue le son de Windows, ou une chaîne vide. */
function nomSortie() {
  const pile = [];
  let id = "";
  try {
    CoInitializeEx(null, 2);
    const enumerateur = [null];
    if (CoCreateInstance(ENUM, null, 23, I_ENUM, enumerateur) < 0) return Promise.resolve("");
    pile.push(enumerateur[0]);
    pile.push(sortie(enumerateur[0], 4, PLACES.sortie, 0, 0));
    const texte = sortie(pile[1], 5, PLACES.un);
    id = koffi.decode(texte, "char16_t", 55).split(".").pop();
    CoTaskMemFree(texte);
  } catch (erreur) {
    console.error(erreur.message);
  } finally {
    pile.reverse().forEach(rendre);
  }
  if (!/^\{[0-9a-f-]{36}\}$/i.test(id)) return Promise.resolve("");
  const cle = `HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\MMDevices\\Audio\\Render\\${id}\\Properties`;
  return new Promise((resoudre) =>
    execFile(
      "reg",
      ["query", cle, "/v", "{b3f8fa53-0004-438e-9003-51a46e139bfc},6"],
      { windowsHide: true },
      (e, out) => resoudre(e ? "" : (/REG_SZ\s+(.*\S)/.exec(out)?.[1] ?? "")),
    ),
  );
}

/**
 * Branchée, une manette PlayStation devient souvent la sortie de son de Windows : le jeu paraît alors
 * muet.
 */
const surManette = async () => /dualsense|dualshock|wireless controller/i.test(await nomSortie());

module.exports = { regler, nomSortie, surManette };
