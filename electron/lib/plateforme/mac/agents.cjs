// Le dialogue avec l'agent chargé dans chaque émulateur (mac/agent.m) : des lignes JSON sur un socket.
const { EventEmitter } = require("events");
const fs = require("fs");
const net = require("net");
const os = require("os");
const path = require("path");

const DELAI = 2000;
/** macOS n'accepte pas de chemin de socket plus long. */
const CHEMIN_MAX = 100;

/** « devant » (agent, dessous) : un émulateur vient de passer au premier plan. */
const evenements = new EventEmitter();
const agents = new Map(); // numéro du programme → agent

class Agent {
  constructor() {
    this.dossier = fs.mkdtempSync(path.join(os.tmpdir(), "cartouche-agent-")); // à ce joueur seul
    this.chemin = path.join(this.dossier, "s");
    if (Buffer.byteLength(this.chemin) > CHEMIN_MAX) throw new Error("Chemin de socket trop long");
    this.numero = 0;
    this.attentes = new Map();
    this.fenetres = [];
    this.son = false;
    this.pret = new Promise((resoudre) => (this.arriver = resoudre));
    this.serveur = net.createServer((prise) => this.accueillir(prise));
    this.serveur.on("error", (erreur) => console.error("Agent :", erreur.message));
    this.serveur.listen(this.chemin);
  }

  accueillir(prise) {
    if (this.prise) return prise.destroy();
    this.prise = prise;
    let reste = "";
    prise.setEncoding("utf8");
    prise.on("error", () => {});
    prise.on("close", () => this.lacher());
    prise.on("data", (morceau) => {
      const lignes = (reste + morceau).split("\n");
      reste = lignes.pop();
      for (const ligne of lignes) this.recevoir(JSON.parse(ligne));
    });
  }

  recevoir(message) {
    if (message.id) {
      this.attentes.get(message.id)?.(message.valeur);
      return;
    }
    if (message.ev === "charge") this.arriver(true);
    if (message.ev === "fenetres") this.fenetres = message.fenetres;
    if (message.ev === "son") this.son = true;
    if (message.ev === "devant") evenements.emit("devant", this, message.dessous);
  }

  /** La réponse de l'agent, ou null s'il n'est pas là, ne répond pas ou s'arrête. */
  demander(quoi, valeurs = {}) {
    if (!this.prise || this.prise.destroyed) return Promise.resolve(null);
    const id = ++this.numero;
    return new Promise((resoudre) => {
      const finir = (valeur) => {
        clearTimeout(fin);
        this.attentes.delete(id);
        resoudre(valeur);
      };
      const fin = setTimeout(finir, DELAI, null);
      this.attentes.set(id, finir);
      this.prise.write(JSON.stringify({ ...valeurs, id, quoi }) + "\n");
    });
  }

  lacher() {
    this.fenetres = [];
    for (const finir of [...this.attentes.values()]) finir(null);
  }

  fermer() {
    this.arriver(false);
    this.prise?.destroy();
    this.serveur.close();
    this.lacher();
    fs.rmSync(this.dossier, { recursive: true, force: true });
  }
}

function suivre(processus, agent) {
  const finir = () => {
    agents.delete(processus.pid);
    agent.fermer();
  };
  processus.once("error", finir);
  processus.once("exit", finir);
  if (!processus.pid) return;
  agent.pid = processus.pid;
  agents.set(processus.pid, agent);
}

module.exports = {
  Agent,
  evenements,
  suivre,
  tous: () => [...agents.values()],
  de: (pid) => agents.get(pid),
  /** L'agent qui tient cette fenêtre : sur Mac, un numéro de fenêtre est unique. */
  deFenetre: (numero) => [...agents.values()].find((a) => a.fenetres.some((f) => f.n === numero)),
};
