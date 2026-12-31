// Les images et les cris que la page demande par une adresse « etat:// ».
const fs = require("fs");
const { net, protocol } = require("electron");
const { pathToFileURL } = require("url");
const runs = require("../lib/runs.cjs");
const fondsBoites = require("../lib/fonds-boites.cjs");
const { cri } = require("../lib/cris/index.cjs");
const session = require("../lib/session.cjs");
const visuels = require("../lib/visuels.cjs");
const { jeuxDuPokemon } = require("./banque.cjs");
const { animationDe, imageDe } = require("./dossier.cjs");
const { jeux, leDossier } = require("./jeux.cjs");
const { reglages } = require("./reglages.cjs");

/** À appeler avant que l'appli soit prête. */
function declarer() {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: "etat",
      privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true },
    },
  ]);
}

function reponseDuCri(cle, espece) {
  const son = cri(jeuxDuPokemon(espece, cle), espece);
  return new Response(son, {
    status: son ? 200 : 404,
    headers: { "content-type": "audio/wav", "access-control-allow-origin": "*" },
  });
}

async function reponseDuModele(cle, nom) {
  const unJeu = jeux().find((x) => x.cle === cle);
  const bloc = unJeu && (await animationDe(unJeu, nom));
  return new Response(bloc || null, {
    status: bloc ? 200 : 404,
    headers: { "content-type": "application/octet-stream", "access-control-allow-origin": "*" },
  });
}

/**
 * etat://ecran : l'image figée du jeu derrière le menu.
 * etat://image/<run>/<emplacement> : vignette d'une sauvegarde.
 * etat://visuel/<jeu>/<logo|fond|heros> : images du jeu.
 * etat://boite/<jeu>/<numero> : un de ses fonds de boîte.
 * etat://modele/<jeu>/<nom> : un Pokémon.
 * etat://anime/<jeu>/<nom>[-gestes] : le même, animé, avec ses gestes.
 * etat://cri/<jeu>/<espece> : son cri, ou celui d'un autre jeu qui le connaît.
 */
function servir() {
  protocol.handle("etat", async (req) => {
    const adresse = new URL(req.url);
    const [cle, nom] = adresse.pathname.slice(1).split("/");
    let fichier = null;
    try {
      if (adresse.host === "ecran") {
        const i = session.image();
        return i
          ? new Response(i, { headers: { "content-type": "image/png", "cache-control": "no-store" } })
          : new Response(null, { status: 404 });
      }
      if (adresse.host === "anime") return await reponseDuModele(cle, nom);
      if (adresse.host === "cri") return reponseDuCri(cle, Number(nom));
      if (adresse.host === "image") fichier = runs.imageEtat(cle, Number(nom));
      else if (adresse.host === "boite") fichier = fondsBoites.imageDe(cle, Number(nom));
      else if (adresse.host === "modele") {
        const j = jeux().find((x) => x.cle === cle);
        if (j) fichier = await imageDe(j, nom);
      } else {
        const unJeu = [...jeux(), ...leDossier().autres].find((x) => x.cle === cle);
        const x = !unJeu
          ? null
          : nom === "logo"
            ? { fichier: visuels.logoDe(cle) }
            : visuels.fond(cle, nom === "heros" ? "auto" : (reglages().fonds?.[cle] ?? "auto"));
        fichier = x?.heros ? await imageDe(unJeu, x.heros) : x?.fichier;
      }
    } catch {}
    if (!fichier || !fs.existsSync(fichier)) return new Response(null, { status: 404 });
    // La page dessine ces images dans une texture : sans cet en-tête, le navigateur l'interdit.
    const reponse = await net.fetch(pathToFileURL(fichier).href);
    return new Response(reponse.body, {
      headers: {
        "access-control-allow-origin": "*",
        "content-type": reponse.headers.get("content-type") ?? "image/png",
      },
    });
  });
}

module.exports = { declarer, servir };
