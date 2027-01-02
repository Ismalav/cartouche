// Lit et écrit la mémoire d'un émulateur par son agent, qui est à l'intérieur : macOS la refuse de l'extérieur.
// Les lectures se font sans attendre la suite du programme, comme sur Windows : d'où ces appels directs au
// système plutôt qu'un socket de Node. Une lecture prend environ 0,1 ms.
const fs = require("fs");
const path = require("path");
const koffi = require("koffi");
const agents = require("./agents.cjs");

const systeme = koffi.load("/usr/lib/libSystem.B.dylib");
const socket = systeme.func("int socket(int domaine, int genre, int protocole)");
const connect = systeme.func("int connect(int s, const uint8_t* adresse, uint32_t taille)");
const setsockopt = systeme.func("int setsockopt(int s, int niveau, int nom, const uint8_t* v, uint32_t t)");
const send = systeme.func("long send(int s, const uint8_t* b, size_t n, int options)");
const recv = systeme.func("long recv(int s, _Out_ uint8_t* b, size_t n, int options)");
const close = systeme.func("int close(int s)");

const AF_UNIX = 1;
const SOCK_STREAM = 1;
const SOL_SOCKET = 0xffff;
const SO_NOSIGPIPE = 0x1022;
const SO_RCVTIMEO = 0x1006;
const TOUT = 0x40; // MSG_WAITALL
const ZONES = 1;
const LIRE = 2;
const ECRIRE = 3;
const SECONDES_MAX = 2;

function ouvrir(pid) {
  const agent = agents.de(pid);
  if (!agent) throw new Error("Programme illisible");
  const s = socket(AF_UNIX, SOCK_STREAM, 0);
  const adresse = Buffer.alloc(106);
  adresse[0] = adresse.length;
  adresse[1] = AF_UNIX;
  adresse.write(`${agent.chemin}.m`, 2);
  const delai = Buffer.alloc(16);
  delai.writeBigInt64LE(BigInt(SECONDES_MAX));
  const un = Buffer.from([1, 0, 0, 0]);
  setsockopt(s, SOL_SOCKET, SO_NOSIGPIPE, un, un.length);
  setsockopt(s, SOL_SOCKET, SO_RCVTIMEO, delai, delai.length);
  if (connect(s, adresse, adresse.length) !== 0) {
    close(s);
    throw new Error("Programme illisible");
  }
  return { s };
}

function fermer(processus) {
  if (processus.s !== null) close(processus.s);
  processus.s = null;
}

function recevoir(processus, taille) {
  const octets = Buffer.alloc(taille);
  return Number(recv(processus.s, octets, taille, TOUT)) === taille ? octets : null;
}

/** L'en-tête de la réponse : une taille, ou -1 si l'adresse n'existe pas. Null si l'émulateur n'est plus là. */
function envoyer(processus, quoi, taille, adresse, suite = Buffer.alloc(0)) {
  const tete = Buffer.alloc(16);
  tete.writeUInt32LE(quoi, 0);
  tete.writeUInt32LE(taille, 4);
  tete.writeBigUInt64LE(BigInt(adresse), 8);
  const demande = Buffer.concat([tete, suite]);
  const envoye = Number(send(processus.s, demande, demande.length, 0)) === demande.length;
  return envoye ? recevoir(processus, 4) : null;
}

/** Null si l'adresse n'existe pas, ou si l'émulateur n'est plus là. */
function demander(processus, quoi, taille, adresse = 0) {
  if (processus.s === null || !taille) return null;
  const entete = envoyer(processus, quoi, taille, adresse);
  const recu = entete ? entete.readInt32LE(0) : null;
  const octets = recu > 0 ? recevoir(processus, recu) : null;
  // Une réponse coupée décalerait toutes les suivantes : on ne lit plus rien.
  if (recu === null || (recu > 0 && !octets)) fermer(processus);
  return octets;
}

const lire = (processus, adresse, taille) => demander(processus, LIRE, taille, adresse);

/** Vrai si tout a été écrit. */
function ecrire(processus, adresse, octets) {
  if (processus.s === null || !octets.length) return false;
  const reponse = envoyer(processus, ECRIRE, octets.length, adresse, octets);
  if (!reponse) fermer(processus);
  return reponse?.readInt32LE(0) === 0;
}

/** Zones de mémoire accessibles d'au moins « mini » octets. */
function* zones(processus, mini) {
  const liste = demander(processus, ZONES, mini) ?? Buffer.alloc(0);
  for (let i = 0; i < liste.length; i += 16)
    yield { base: Number(liste.readBigUInt64LE(i)), taille: Number(liste.readBigUInt64LE(i + 8)) };
}

let photos = 0;

/** Image d'une fenêtre, même recouverte : { l, h, px } en BVRA. */
async function photographier(h) {
  const agent = agents.deFenetre(h);
  if (!agent) return null;
  const fichier = path.join(agent.dossier, `photo-${++photos}`);
  const taille = await agent.demander("photo", { n: h, fichier });
  try {
    return taille && { ...taille, px: fs.readFileSync(fichier) };
  } finally {
    fs.rmSync(fichier, { force: true });
  }
}

module.exports = { ouvrir, fermer, lire, ecrire, zones, photographier };
