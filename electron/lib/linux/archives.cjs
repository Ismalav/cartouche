// Ouvre les archives des outils sous Linux, sans rien demander au système : « unzip » n'y est pas
// toujours, et une AppImage lancée telle quelle réclame FUSE. Elle est donc dépliée une fois pour toutes.
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const { promisify } = require("util");
const { execFile } = require("child_process");

const executer = promisify(execFile);
const degonfler = promisify(zlib.inflateRaw);

const FIN = 0x06054b50;
const ENTREE = 0x02014b50;

/** Les fichiers d'un zip, d'après la liste qui le termine. */
function* entrees(zip) {
  let fin = zip.length - 22;
  while (fin >= 0 && zip.readUInt32LE(fin) !== FIN) fin--;
  if (fin < 0) throw new Error("Zip sans liste de fichiers");
  let ici = zip.readUInt32LE(fin + 16);
  for (let reste = zip.readUInt16LE(fin + 10); reste > 0; reste--) {
    if (zip.readUInt32LE(ici) !== ENTREE) throw new Error("Zip abîmé");
    const [nom, plus, note] = [28, 30, 32].map((place) => zip.readUInt16LE(ici + place));
    yield {
      nom: zip.toString("utf8", ici + 46, ici + 46 + nom),
      methode: zip.readUInt16LE(ici + 10),
      taille: zip.readUInt32LE(ici + 20),
      place: zip.readUInt32LE(ici + 42),
    };
    ici += 46 + nom + plus + note;
  }
}

async function dezipper(archive, dossier) {
  const zip = await fs.promises.readFile(archive);
  for (const { nom, methode, taille, place } of entrees(zip)) {
    const sortie = path.join(dossier, nom);
    if (path.relative(dossier, sortie).startsWith("..")) throw new Error(`Chemin refusé : ${nom}`);
    if (nom.endsWith("/")) {
      fs.mkdirSync(sortie, { recursive: true });
      continue;
    }
    if (methode !== 0 && methode !== 8) throw new Error(`Compression inconnue : ${nom}`);
    const debut = place + 30 + zip.readUInt16LE(place + 26) + zip.readUInt16LE(place + 28);
    const contenu = zip.subarray(debut, debut + taille);
    fs.mkdirSync(path.dirname(sortie), { recursive: true });
    await fs.promises.writeFile(sortie, methode ? await degonfler(contenu) : contenu);
  }
}

/** L'AppImage se déplie elle-même, dans « squashfs-root ». */
async function deplier(image, dossier) {
  fs.chmodSync(image, 0o755);
  await executer(image, ["--appimage-extract"], { cwd: dossier, maxBuffer: 64 << 20 });
}

async function extraire(archive, dossier) {
  if (fs.readFileSync(archive).toString("latin1", 0, 2) !== "PK") return deplier(archive, dossier);
  await dezipper(archive, dossier);
  // Le zip de melonDS ne contient que son AppImage.
  const image = fs.readdirSync(dossier).find((nom) => nom.endsWith(".AppImage"));
  if (!image) return;
  await deplier(path.join(dossier, image), dossier);
  fs.rmSync(path.join(dossier, image));
}

/** Une archive choisie par le joueur. Pour un .7z ou un .rar, il faut le programme 7z du système. */
async function ouvrir(archive, dossier) {
  const debut = Buffer.alloc(2);
  const descripteur = fs.openSync(archive, "r");
  try {
    fs.readSync(descripteur, debut, 0, 2, 0);
  } finally {
    fs.closeSync(descripteur);
  }
  if (debut.toString("latin1") === "PK") return dezipper(archive, dossier);
  await executer("7z", ["x", archive, `-o${dossier}`, "-y"], { maxBuffer: 64 << 20 });
}

module.exports = { extraire, ouvrir, dezipper };
