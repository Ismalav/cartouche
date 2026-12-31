const { f32, texte, u16, u32, v3 } = require("./octets.cjs");
const { commandes } = require("./commandes.cjs");
const { BITS, image } = require("./textures.cjs");
const { etages, etat, sommets } = require("./maillage.cjs");
const { courbe } = require("./courbe.cjs");
const { IMAGES } = require("./pose.cjs");

function bch(brut) {
  const octets = Buffer.from(brut);
  const neuf = octets[4] >= 0x21;
  const adresses = [8, 12, 16, 20].map((i) => u32(octets, i));
  const ext = neuf ? u32(octets, 24) : 0;
  const entete = neuf ? 28 : 24;
  const rel = u32(octets, entete);
  const nombre = u32(octets, entete + (neuf ? 24 : 20));
  const base = [
    adresses[0],
    adresses[1],
    adresses[2],
    adresses[2],
    adresses[3],
    adresses[3],
    adresses[3],
    adresses[3] + 2 ** 31,
    adresses[3],
    ext,
    ext,
    ext,
    ext + 2 ** 31,
    ext,
  ];
  for (let i = rel; i + 4 <= Math.min(rel + nombre, octets.length); i += 4) {
    const reference = u32(octets, i);
    let cible = (reference >>> 25) & 15;
    const adresse = base[reference >>> 29] + (reference & 0x1ffffff) * (cible === 1 ? 1 : 4);
    if (octets[4] > 7 && !neuf && cible >= 6) cible--;
    if (adresse + 4 <= octets.length)
      octets.writeUInt32LE((u32(octets, adresse) + (base[cible] ?? 0)) >>> 0, adresse);
  }
  const dict = (k) => {
    const o = adresses[0] + k * 12;
    return Array.from({ length: u32(octets, o + 4) }, (_, i) => u32(octets, u32(octets, o) + i * 4));
  };
  return { b: octets, neuf, dict };
}

function textures6(brut) {
  const textures = {};
  if (brut?.toString("latin1", 0, 3) !== "BCH") return textures;
  const { b: octets, dict } = bch(brut);
  for (const place of dict(3)) {
    const { reg } = commandes(octets, u32(octets, place), u32(octets, place + 4));
    const hauteur = reg[0x82] & 0x7ff;
    const largeur = (reg[0x82] >>> 16) & 0x7ff;
    const format = octets[place + 0x18];
    textures[texte(octets, u32(octets, place + 0x1c))] = () =>
      image(
        octets.subarray(reg[0x85], reg[0x85] + (largeur * hauteur * BITS[format]) / 8),
        largeur,
        hauteur,
        format,
      );
  }
  return textures;
}

function modele6(brut) {
  const { b: octets, neuf, dict } = bch(brut);
  const modele = dict(0)[0];
  const t = (o) => (u32(octets, o) ? texte(octets, u32(octets, o)) : "");
  const os = Array.from({ length: u32(octets, modele + 0x74) }, (_, i) => {
    const place = u32(octets, modele + 0x70) + i * 0x64;
    return {
      nom: t(place + 0x5c),
      parent: octets.readInt16LE(place + 4),
      ssc: !!((u32(octets, place) >>> 22) & 1),
      s: v3(octets, place + 8),
      r: v3(octets, place + 20),
      t: v3(octets, place + 32),
    };
  });
  const pasM = neuf ? 0x2c : 0x58;
  const mats = Array.from({ length: u32(octets, modele + 0x38) }, (_, i) => {
    const place = u32(octets, modele + 0x34) + i * pasM;
    const params = u32(octets, place);
    const cmds = commandes(octets, u32(octets, params + 0xc8), u32(octets, params + 0xcc));
    const noms = place + (neuf ? 0x1c : 0x48);
    const map = neuf ? u32(octets, place + 0x18) : place + 0x18;
    return {
      nom: t(noms + 12),
      ...etages(cmds.reg),
      ...etat(cmds.reg),
      sources: cmds.uni[10] ?? [0, 0, 0, 0],
      consts: Array.from({ length: 6 }, (_x, k) => u32(octets, params + 0x6c + k * 4)),
      choix: Array.from({ length: 6 }, (_x, k) => (u32(octets, params + 0xc0) >>> (k * 4)) & 15),
      tex: [0, 1, 2].map((k) => {
        const placeTexture = params + 0xc + k * 24;
        return {
          nom: t(noms + k * 4),
          genre: octets[placeTexture + 2],
          sx: f32(octets, placeTexture + 4),
          sy: f32(octets, placeTexture + 8),
          r: f32(octets, placeTexture + 12),
          tx: f32(octets, placeTexture + 16),
          ty: f32(octets, placeTexture + 20),
          u: octets[map + k * 16 + 1],
          v: octets[map + k * 16 + 2],
        };
      }),
    };
  });
  const parties = [];
  for (let i = 0; i < u32(octets, modele + 0x44); i++) {
    const place = u32(octets, modele + 0x40) + i * 0x38;
    const cmds = commandes(octets, u32(octets, place + 8), u32(octets, place + 12));
    const subs = [];
    for (let j = 0; j < u32(octets, place + 0x14); j++) {
      const sousMaille = u32(octets, place + 0x10) + j * 0x34;
      const registres = commandes(octets, u32(octets, sousMaille + 0x2c), u32(octets, sousMaille + 0x30)).reg;
      const x = registres[0x227];
      const gros = x >>> 31;
      const adresse = x & 0x7fffffff;
      subs.push({
        rigide: octets[sousMaille] !== 1,
        os: Array.from({ length: 20 }, (_, k) => u16(octets, sousMaille + 4 + k * 2)).slice(
          0,
          u16(octets, sousMaille + 2),
        ),
        idx: Uint16Array.from({ length: registres[0x228] }, (_, k) =>
          gros ? u16(octets, adresse + k * 2) : octets[adresse + k],
        ),
        mode: (registres[0x25e] >>> 8) & 3,
      });
    }
    const nombre = Math.max(...subs.map((s) => s.idx.reduce((p, q) => Math.max(p, q), 0))) + 1;
    const echelles = cmds.uni[7] ?? [1, 1, 1, 1];
    const echellesSuite = cmds.uni[8] ?? [1, 1, 1, 1];
    parties.push({
      mat: mats[u16(octets, place)],
      rang: (u16(octets, place + 6) >> 8) & 3,
      prio: octets[place + 6],
      sommets: sommets(
        cmds,
        octets.subarray(cmds.reg[0x203]),
        nombre,
        (n) => (n < 4 ? echelles[n] : n < 7 ? echellesSuite[n - 4] : n === 8 ? echellesSuite[3] : 1),
        cmds.uni[6],
      ),
      subs,
    });
  }
  return { os, parties };
}

/** Ici, les pentes sont données par seconde. */
const IMAGES_PAR_SECONDE = 30;

/** Animations de combat de la génération 6. « i » : rang de l'animation. */
function pose6(octets, i) {
  if (!octets || octets.length < 16 || i + 1 >= u32(octets, 0)) return null;
  let place = u32(octets, 4);
  const nombre = octets[place];
  const debutSquelette = [{ nom: "Origin", f: 0 }];
  const debut = u32(octets, 8 + i * 4);
  if (!debut) return null;
  place += 2;
  for (let k = 1; k < nombre; k++, place += 3) debutSquelette.push({ f: octets[place + 1] });
  for (let k = 1; k < nombre; k++) {
    debutSquelette[k].nom = texte(octets, place);
    place += debutSquelette[k].nom.length + 1;
  }
  place = debut;
  const nombreOs = u16(octets, place);
  const images = u16(octets, place + 2);
  const oct = [];
  place += 4;
  let curseur = 0;
  let nombreCles = 0;
  for (let k = 0; k < nombreOs; k++) {
    if (!(k & 7)) {
      curseur = octets.readUIntLE(place, 3);
      place += 3;
    }
    oct.push(curseur & 7);
    if ((curseur & 7) > 5) nombreCles++;
    curseur >>= 3;
  }
  const largeurCle = images > 255 ? 2 : 1;
  const rythmes = [];
  if (largeurCle === 2) place += place & 1;
  for (let k = 0; k < nombreCles; k++) {
    const x = largeurCle === 2 ? u16(octets, place) : octets[place];
    place += largeurCle;
    const milieu = Array.from({ length: x }, (_, j) =>
      largeurCle === 2 ? u16(octets, place + j * 2) : octets[place + j],
    );
    rythmes.push([0, ...milieu, images]);
    place += largeurCle * x;
  }
  place = (place + 3) & ~3;
  const pose = { [IMAGES]: images };
  let canal = 0;
  let t = 0;
  for (let k = 2; k < nombreOs; k++) {
    if (oct[k] === 1) {
      canal += 3;
      continue;
    }
    const os = debutSquelette[Math.floor(canal / 9)];
    let valeur = [0, 0, Math.PI / 2, Math.PI, -Math.PI / 2][oct[k]] ?? 0;
    if (oct[k] === 5) {
      valeur = f32(octets, place);
      place += 4;
    } else if (oct[k] > 5) {
      const cles = rythmes[t++];
      const pas = (oct[k] - 5) * 4;
      valeur = courbe(
        cles,
        (j) => f32(octets, place + j * pas),
        pas > 4 && ((j) => f32(octets, place + j * pas + 4) / IMAGES_PAR_SECONDE),
      );
      place += cles.length * pas;
    }
    if (os) {
      const p = (pose[os.nom] ??= { monde: !!(os.f & 8) });
      (p["trs"[Math.floor((canal % 9) / 3)]] ??= [])[canal % 3] = valeur;
    }
    canal++;
  }
  return pose;
}

module.exports = { textures6, modele6, pose6 };
