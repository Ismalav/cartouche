// Les images et les cris que la page demande par une adresse « etat:// ».
const fs = require("fs");
const { net, protocol } = require("electron");
const { pathToFileURL } = require("url");
const runs = require("../lib/runs.cjs");
const fondsBoites = require("../lib/fonds-boites.cjs");
const { cri } = require("../lib/cris/index.cjs");
const session = require("../lib/session.cjs");
const { consoleDe } = require("../lib/rom.cjs");
const themes = require("../lib/themes.cjs");
const visuels = require("../lib/visuels.cjs");
const { jeuxDuPokemon, jeuxRecents } = require("./banque.cjs");
const { animationDe, imageDe } = require("./dossier.cjs");
const { jeux, jeuxConnus, leDossier } = require("./jeux.cjs");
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

async function reponseDuModele(unJeu, nom) {
  const bloc = unJeu && (await animationDe(unJeu, nom));
  return new Response(bloc || null, {
    status: bloc ? 200 : 404,
    headers: { "content-type": "application/octet-stream", "access-control-allow-origin": "*" },
  });
}

/** « 179 » ou « 179-brillant », comme un thème l'écrit. */
function lireDemande(demande) {
  const [espece, brillant] = demande.split("-");
  return { espece: Number(espece), nom: `${Number(espece)}-0-0-${brillant === "brillant" ? 1 : 0}` };
}

/** Le jeu 3DS le plus récent qui le connaît : seuls ceux d'Alola ont la marche. */
function pourLeTroupeau(demande) {
  const { espece, nom } = lireDemande(demande);
  const enTroisD = jeuxDuPokemon(espece).find(({ cle }) => consoleDe(cle) === "3ds");
  return [enTroisD && jeux().find(({ cle }) => cle === enTroisD.cle), `${nom}-marche`];
}

/** Son image, prise dans le jeu le plus récent qui l'a. */
async function pokemonPourTheme(demande) {
  const { espece, nom } = lireDemande(demande);
  for (const { cle } of jeuxDuPokemon(espece)) {
    const fichier = await imageDe(
      jeux().find((jeu) => jeu.cle === cle),
      `${nom}-grand`,
    );
    if (fichier) return fichier;
  }
  return null;
}

function fichierDuTheme(nom) {
  return new Response(fs.readFileSync(themes.cheminDe(nom)), {
    headers: { "content-type": themes.typeDe(nom), "access-control-allow-origin": "*" },
  });
}

/**
 * etat://ecran : l'image figée du jeu derrière le menu.
 * etat://image/<run>/<emplacement> : vignette d'une sauvegarde.
 * etat://visuel/<jeu>/<logo|fond|heros> : images du jeu.
 * etat://boite/<jeu>/<numero> : un de ses fonds de boîte.
 * etat://boite/<numero> : le même numéro, dans n'importe quel jeu du joueur.
 * etat://modele/<jeu>/<nom> : un Pokémon.
 * etat://pokemon/<espece>[-brillant] : un Pokémon, sans choisir le jeu.
 * etat://anime/<jeu>/<nom>[-gestes] : le même, animé, avec ses gestes.
 * etat://troupeau/<espece>[-brillant] : le même, avec sa marche, sans choisir le jeu.
 * etat://cri/<jeu>/<espece> : son cri, ou celui d'un autre jeu qui le connaît.
 * etat://theme/<fichier> : un thème CSS du joueur, ou une image rangée à côté.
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
      if (adresse.host === "theme") return fichierDuTheme(decodeURIComponent(cle));
      if (adresse.host === "anime")
        return await reponseDuModele(
          jeux().find((x) => x.cle === cle),
          nom,
        );
      if (adresse.host === "troupeau") return await reponseDuModele(...pourLeTroupeau(cle));
      if (adresse.host === "cri") return reponseDuCri(cle, Number(nom));
      if (adresse.host === "image") fichier = runs.imageEtat(cle, Number(nom));
      else if (adresse.host === "pokemon") fichier = await pokemonPourTheme(cle);
      else if (adresse.host === "boite")
        fichier = nom
          ? fondsBoites.imageDe(cle, Number(nom))
          : await fondsBoites.trouver(jeuxRecents(), Number(cle));
      else if (adresse.host === "modele") {
        const j = jeuxConnus().find((x) => x.cle === cle);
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
