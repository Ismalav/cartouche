// Le statut affiché sur Discord, par le canal que Discord ouvre sur ce PC. Rien ne part si Discord est fermé.
const crypto = require("crypto");
const net = require("net");
const { systeme } = require("./plateforme/index.cjs");

/** L'application créée par Ismael sur le site de Discord. Ce numéro est public. */
const APPLICATION = "1588032270172692552";
const CANAUX = 10;
const SALUT = 0;
const MESSAGE = 1;
const ADIEU = 2;
const APPEL = 3;
const REPONSE = 4;

const paquet = (genre, contenu) => {
  const texte = Buffer.from(JSON.stringify(contenu));
  const entete = Buffer.alloc(8);
  entete.writeUInt32LE(genre, 0);
  entete.writeUInt32LE(texte.length, 4);
  return Buffer.concat([entete, texte]);
};

/** Coupe ce qui arrive en messages entiers. Rend aussi le reste, à compléter. */
function decouper(recu) {
  const messages = [];
  let place = 0;
  while (recu.length - place >= 8) {
    const fin = place + 8 + recu.readUInt32LE(place + 4);
    if (fin > recu.length) break;
    messages.push({
      genre: recu.readUInt32LE(place),
      contenu: JSON.parse(recu.toString("utf8", place + 8, fin)),
    });
    place = fin;
  }
  return { messages, reste: recu.subarray(place) };
}

const ouvrir = (chemin) =>
  new Promise((resoudre) => {
    const prise = net.connect(chemin);
    prise.once("connect", () => resoudre(prise));
    prise.once("error", () => resoudre(null));
  });

async function trouver(prefixes) {
  for (const prefixe of prefixes)
    for (let numero = 0; numero < CANAUX; numero++) {
      const prise = await ouvrir(prefixe + numero);
      if (prise) return prise;
    }
  return null;
}

function creer({ prefixe } = {}) {
  let prise = null;
  let pret = false;
  let cherche = false;
  let voulu = null;
  let montre = null;

  function envoyer() {
    const texte = JSON.stringify(voulu);
    if (!pret || texte === montre) return;
    montre = texte;
    prise.write(
      paquet(MESSAGE, {
        cmd: "SET_ACTIVITY",
        args: { pid: process.pid, ...(voulu && { activity: voulu }) },
        nonce: crypto.randomUUID(),
      }),
    );
  }

  function oublier() {
    prise = null;
    pret = false;
    montre = null;
  }

  function recevoir({ genre, contenu }) {
    if (genre === APPEL) prise?.write(paquet(REPONSE, contenu));
    if (genre === ADIEU) prise?.destroy();
    if (contenu.evt !== "READY") return;
    pret = true;
    envoyer();
  }

  function ecouter() {
    let attente = Buffer.alloc(0);
    prise.on("error", () => {});
    prise.on("close", oublier);
    prise.on("data", (morceau) => {
      try {
        const { messages, reste } = decouper(Buffer.concat([attente, morceau]));
        attente = reste;
        messages.forEach(recevoir);
      } catch {
        prise?.destroy();
      }
    });
    prise.write(paquet(SALUT, { v: 1, client_id: APPLICATION }));
  }

  /** « statut » null : plus rien n'est affiché. À rappeler de temps en temps : Discord peut s'ouvrir après. */
  async function montrer(statut) {
    voulu = statut;
    if (prise) return envoyer();
    if (!statut || cherche) return;
    cherche = true;
    prise = await trouver(prefixe ? [prefixe] : systeme.discord());
    cherche = false;
    if (prise) ecouter();
  }

  return { montrer };
}

module.exports = { creer, decouper, paquet };
