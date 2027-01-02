// Tout ce qui dépend du système passe par ici. « windows », « mac » et « linux » offrent les mêmes parties, avec les
// mêmes noms ; le reste de l'appli ne sait pas sur quel système il tourne.
//  - systeme : dossiers, archives, mémoire libre, nom du système ;
//  - paquets : où prendre les émulateurs et le randomizer ;
//  - programme : lancer un émulateur, savoir s'il est ouvert, l'arrêter ;
//  - fenetre : les fenêtres d'un émulateur, et les touches qu'on leur envoie ;
//  - cadre : poser ces fenêtres dans celle de Cartouche, donner le premier plan ;
//  - application : la fenêtre de Cartouche elle-même ;
//  - processus : mémoire et image d'un émulateur ; volume : son son ;
//  - manette, carte, plantage : manettes, cartes graphiques, arrêts notés par le système.
const DOSSIER = { darwin: "mac", linux: "linux" }[process.platform] ?? "windows";

const PARTIES = [
  "systeme",
  "paquets",
  "programme",
  "fenetre",
  "cadre",
  "application",
  "processus",
  "volume",
  "manette",
  "carte",
  "plantage",
];

// Chargées à la demande : lire un chemin n'a pas besoin des fenêtres du système.
for (const nom of PARTIES)
  Object.defineProperty(module.exports, nom, {
    enumerable: true,
    get: () => require(`./${DOSSIER}/${nom}.cjs`),
  });
