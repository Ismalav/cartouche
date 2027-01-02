// Un faux ami pour essayer le Soul Link seul : il entre dans un salon et fait semblant d'attraper et de
// perdre des Pokémon. Marche sous Linux comme sous Windows. Usage : node scripts/ami.cjs CODE [NOM]
// Avec des noms différents, on peut en lancer jusqu'à trois.
const crypto = require("crypto");
const readline = require("readline");
const relais = require("../electron/lib/relais.cjs");
const sl = require("../electron/lib/soullink.cjs");

/** Numéros de Boundless Black 2 : des zones et des Pokémon du début du jeu. */
const ZONES = { pavonnay: 117, route19: 124, route20: 125, ranch: 130, ondes: 118 };
const ESPECES = [495, 501, 504, 506, 509, 519];

const code = sl.lireCode(process.argv[2] ?? "");
const { sujet, cle } = sl.salon(code);
/** Ce que fait le faux ami, comme le vrai Cartouche le raconterait. */
const statut = { zone: ZONES.pavonnay, badges: 0, combat: null, equipe: [] };
const lien = {
  pseudo: process.argv[3] ?? "Faux ami",
  joueur: "ami-" + sujet.slice(-8) + (process.argv[3] ? "-" + process.argv[3] : ""),
  moi: [],
  amis: {},
};
const nomZone = (n) => Object.keys(ZONES).find((k) => ZONES[k] === n) ?? `zone ${n}`;

const envoyer = (bonjour = false) => fil.envoyer(sl.emballer(cle, sl.message(lien, "bb2", bonjour, statut)));

const montrer = (qui, liste) => {
  console.log(`${qui} :`);
  liste.forEach((p, i) =>
    console.log(`  ${i + 1}. n° ${p.espece}, ${nomZone(p.zone)}${p.mort ? ", K.O." : ""}`),
  );
  if (!liste.length) console.log("  rien");
};

let reponse;
const fil = relais.rejoindre(sujet, {
  recevoir(texte, ancien) {
    const recu = sl.dechiffrer(cle, texte);
    if (!recu || recu.joueur === lien.joueur) return;
    sl.accueillir(lien, recu, ancien);
    if (ancien) return;
    montrer("\nReçu de " + (recu.nom || "Cartouche"), recu.pokemons);
    if (!recu.bonjour) return;
    clearTimeout(reponse);
    reponse = setTimeout(envoyer, 1500);
  },
  surEtat(oui) {
    console.log(oui ? "Connecté au salon." : "Liaison coupée, nouvel essai…");
    if (oui) envoyer(true);
  },
});

console.log(`Commandes :
  capture ZONE    ZONE : ${Object.keys(ZONES).join(", ")}
  ko NUMERO       mon Pokémon de ce numéro tombe
  vie NUMERO      il n'est plus K.O.
  lieu ZONE       je change de zone
  combat          je tombe sur un Pokémon sauvage, ou le combat finit
  liste           ce que chacun a
  fin`);

readline.createInterface({ input: process.stdin }).on("line", (ligne) => {
  const [quoi, valeur] = ligne.trim().toLowerCase().split(/\s+/);
  if (quoi === "capture" && Object.hasOwn(ZONES, valeur)) {
    const n = lien.moi.length;
    lien.moi.push({
      pid: n + 1,
      zone: ZONES[valeur],
      espece: ESPECES[n % ESPECES.length],
      forme: 0,
      genes: crypto.randomInt(2 ** 30),
    });
    if (n < 6) statut.equipe.push([ESPECES[n % ESPECES.length], 0, 5 + n, 20, 20]);
    statut.zone = ZONES[valeur];
    envoyer();
  } else if ((quoi === "ko" || quoi === "vie") && lien.moi[valeur - 1]) {
    lien.moi[valeur - 1].mort = quoi === "ko";
    if (statut.equipe[valeur - 1]) statut.equipe[valeur - 1][3] = quoi === "ko" ? 0 : 20;
    envoyer();
  } else if (quoi === "lieu" && Object.hasOwn(ZONES, valeur)) {
    statut.zone = ZONES[valeur];
    envoyer();
  } else if (quoi === "combat") {
    statut.combat = statut.combat ? null : [509, 0, 4, 1];
    envoyer();
  } else if (quoi === "fin") {
    fil.fermer();
    process.exit();
  } else if (quoi !== "liste") return console.log("Commande inconnue.");
  montrer("Moi", lien.moi);
  if (quoi === "liste") for (const a of Object.values(lien.amis)) montrer(a.nom || "Cartouche", a.pokemons);
});
