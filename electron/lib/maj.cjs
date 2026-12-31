// Mises à jour, comme dans Cap. Deux sources, la plus récente gagne :
//  - ce PC : cartouche/release/version.json, écrit par « npm run release » ;
//  - GitHub : la dernière version publiée. La demande ne contient aucune donnée.
// L'installateur fait le remplacement une fois l'appli fermée, puis la relance. Les parties ne bougent pas.
const { spawn } = require("child_process");
const crypto = require("crypto");
const { once } = require("events");
const fs = require("fs");
const os = require("os");
const path = require("path");
const chemins = require("./chemins.cjs");
const { Souci } = require("./util.cjs");
const { langue } = require("./langue.cjs");
const { MAC } = require("./plateforme.cjs");
const DEPOT = "Ismalav/cartouche";
const DOSSIER = process.env.CARTOUCHE_MAJ_DIR || path.join(os.homedir(), "cartouche", "release");
const TRAVAIL = path.join(chemins.base, "maj");
const API = process.env.CARTOUCHE_MAJ_API || `https://api.github.com/repos/${DEPOT}/releases/latest`;

/** Sur Mac, la release porte aussi un .dmg, ajouté par GitHub (voir .github/workflows/macos.yml). */
const INSTALLATEUR = MAC
  ? {
      nom: (v) => `Cartouche-${v}-mac-arm64.dmg`,
      motif: /^Cartouche-.*-mac-arm64\.dmg$/i,
      recu: "Cartouche.dmg",
    }
  : {
      nom: (v) => `Installer-Cartouche-${v}.exe`,
      motif: /^Installer-Cartouche-.*\.exe$/i,
      recu: "installateur.exe",
    };

/** Sur Mac, le .dmg s'ouvre et le joueur glisse la nouvelle version dans Applications. */
const commandeInstaller = (fichier) =>
  MAC
    ? ["/usr/bin/open", [fichier]]
    : [
        fichier,
        [
          "/maj",
          `/pid=${process.pid}`,
          ...(process.env.CARTOUCHE_MAJ_CIBLE ? [`/dossier=${process.env.CARTOUCHE_MAJ_CIBLE}`] : []),
        ],
      ];

function plusRecent(installateur, b) {
  const nombres = (v) =>
    String(v)
      .replace(/^v/, "")
      .split(".")
      .map((x) => parseInt(x, 10) || 0);
  const x = nombres(installateur);
  const y = nombres(b);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}

/** Les notes publiées ont une partie par langue. Les anciennes, sans titre, restent entières. */
function notesPour(texte, code) {
  const parties = String(texte ?? "").split(/^## (English|Français)\s*$/m);
  const i = parties.indexOf(code === "en" ? "English" : "Français");
  return (i < 0 ? parties[0] : parties[i + 1]).replace(/^- /gm, "").trim();
}

/** Selon la raison du refus, Windows fait échouer « spawn » tout de suite ou par un événement. */
async function demarrer(fichier, parametres) {
  try {
    const processus = spawn(fichier, parametres, { detached: true, stdio: "ignore", cwd: os.tmpdir() });
    await once(processus, "spawn");
    processus.unref();
  } catch (erreur) {
    console.error(erreur);
    throw new Souci(
      "Windows ou ton antivirus a bloqué l'installateur. Télécharge la mise à jour sur la page GitHub de Cartouche.",
    );
  }
}

function creer({ version, installee, quitter, change }) {
  let etat = { version: null, notes: "", phase: "repos", part: 0, vuLe: 0 };
  let source = null;
  const poser = (o) => {
    etat = { ...etat, ...o };
    change();
  };
  const surCePc = () => {
    try {
      const publiee = JSON.parse(fs.readFileSync(path.join(DOSSIER, "version.json"), "utf8"));
      const f = path.join(DOSSIER, INSTALLATEUR.nom(publiee.version));
      return fs.existsSync(f) ? { version: publiee.version, notes: publiee.notes, fichier: f } : null;
    } catch {
      return null;
    }
  };
  const surGithub = async () => {
    try {
      const reponse = await fetch(API, {
        headers: { "User-Agent": "Cartouche", Accept: "application/vnd.github+json" },
        signal: AbortSignal.timeout(15000),
      });
      if (!reponse.ok) return null;
      const publication = await reponse.json();
      const installateur = (publication.assets ?? []).find((x) => INSTALLATEUR.motif.test(x.name));
      return installateur
        ? {
            version: String(publication.tag_name).replace(/^v/, ""),
            notes: String(publication.body ?? "").slice(0, 2000),
            enLigne: installateur,
          }
        : null;
    } catch {
      return null;
    }
  };
  async function verifier() {
    if (etat.phase !== "repos") return;
    const l = [surCePc(), await surGithub()].filter((s) => s && plusRecent(s.version, version));
    source = l.length === 2 && plusRecent(l[1].version, l[0].version) ? l[1] : (l[0] ?? null);
    poser({ version: source?.version ?? null, notes: source?.notes ?? "", vuLe: Date.now() });
  }
  async function telecharger(installateur) {
    const fichier = path.join(TRAVAIL, INSTALLATEUR.recu);
    let reponse;
    try {
      reponse = await fetch(installateur.browser_download_url, { headers: { "User-Agent": "Cartouche" } });
    } catch {}
    if (!reponse?.ok || !reponse.body)
      throw new Souci("Le téléchargement n'a pas démarré. Vérifie ta connexion, puis réessaie.");
    const empreinte = crypto.createHash("sha256");
    const descripteur = fs.openSync(fichier, "w");
    let recu = 0;
    let octetsRecus = 0;
    try {
      for await (const morceau of reponse.body) {
        fs.writeSync(descripteur, morceau);
        empreinte.update(morceau);
        recu += morceau.length;
        if (recu / installateur.size - octetsRecus > 0.02)
          poser({ part: (octetsRecus = recu / installateur.size) });
      }
    } catch {
      throw new Souci("Le téléchargement s'est interrompu. Réessaie.");
    } finally {
      fs.closeSync(descripteur);
    }
    if (!installateur.digest || installateur.digest !== "sha256:" + empreinte.digest("hex"))
      throw new Souci("Le fichier téléchargé est abîmé. Réessaie.");
    return fichier;
  }
  async function installer() {
    if (etat.phase !== "repos") return;
    if (!installee) throw new Souci("Seule l'application installée peut se mettre à jour.");
    if (!source) throw new Souci("Aucune nouvelle version.");
    try {
      poser({ phase: "telechargement", part: 0 });
      nettoyer();
      fs.mkdirSync(TRAVAIL, { recursive: true });
      const fichier = source.fichier ?? (await telecharger(source.enLigne));
      poser({ phase: "installation", part: 1 });
      const processus = spawn(...commandeInstaller(fichier), {
        detached: true,
        stdio: "ignore",
        cwd: os.tmpdir(),
      });
      await new Promise((ok, non) => {
        processus.once("spawn", ok);
        processus.once("error", () =>
          non(new Souci("L'installation n'a pas pu démarrer. Ton antivirus l'a peut-être bloquée.")),
        );
      });
      processus.unref();
      await demarrer(fichier, [
        "/maj",
        `/pid=${process.pid}`,
        ...(process.env.CARTOUCHE_MAJ_CIBLE ? [`/dossier=${process.env.CARTOUCHE_MAJ_CIBLE}`] : []),
      ]);
      quitter();
    } catch (erreur) {
      poser({ phase: "repos" });
      throw erreur;
    }
  }
  return { verifier, installer, etat: () => ({ ...etat, notes: notesPour(etat.notes, langue()) }) };
}

const nettoyer = () => {
  try {
    fs.rmSync(TRAVAIL, { recursive: true, force: true });
  } catch {}
};

module.exports = { creer, demarrer, notesPour, nettoyer, plusRecent, DEPOT };
