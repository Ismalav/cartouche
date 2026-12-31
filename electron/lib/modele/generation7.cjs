const { f32, texte, u16, u32, v3 } = require("./octets.cjs");
const { image } = require("./textures.cjs");
const { etages, etat, sommets } = require("./maillage.cjs");
const { commandes } = require("./commandes.cjs");
const { courbe } = require("./courbe.cjs");
const { CACHES, IMAGES } = require("./pose.cjs");

function textures7(octets) {
  if (!octets || octets.length < 0x80 || u32(octets, 0) !== 0x15041213) return {};
  const FORMATS = {
    2: 3,
    3: 1,
    4: 0,
    0x16: 4,
    0x17: 2,
    0x23: 5,
    0x24: 6,
    0x25: 7,
    0x26: 8,
    0x27: 9,
    0x28: 10,
    0x29: 11,
    0x2a: 12,
    0x2b: 13,
  };
  return {
    [texte(octets, 0x28, 64)]: () =>
      image(
        octets.subarray(0x80, 0x80 + u32(octets, 0x18)),
        u16(octets, 0x68),
        u16(octets, 0x6a),
        FORMATS[u16(octets, 0x6c)],
      ),
  };
}

function programme7(octets) {
  if (!octets || octets.length < 0xa0) return null;
  const n = u32(octets, 0x70);
  return { nom: texte(octets, 0x20, 64), ...etages(commandes(octets, 0xc0, n >> 2).reg) };
}

function modele7(octets, programmes) {
  let place = 0x20;
  const saut = () => {
    place = (place + 15) & ~15;
  };
  const court = () => {
    const longueur = octets[place++];
    const lu = texte(octets, place, longueur);
    place += longueur;
    return lu;
  };
  const hache = () => {
    place += 4;
    return court();
  };
  const table = () => {
    const longueur = u32(octets, place);
    place += 4 + longueur * 0x44;
    return longueur;
  };
  table();
  table();
  const nMat = table();
  const nMail = table();
  place += 0x60;
  place += 16 + u32(octets, place) + u32(octets, place + 4);
  const os = [];
  const nombre = u32(octets, place);
  place += 16;
  for (let i = 0; i < nombre; i++) {
    const nom = court();
    const attribut = court();
    const f = octets[place++];
    os.push({
      nom,
      p: attribut,
      f,
      ssc: true,
      s: v3(octets, place),
      r: v3(octets, place + 12),
      t: v3(octets, place + 24),
    });
    place += 36;
  }
  for (const x of os) x.parent = os.findIndex((y) => y.nom === x.p);
  saut();
  const lut = u32(octets, place);
  const taille = u32(octets, place + 4);
  place += 8;
  saut();
  place += lut * (taille + 16);
  const mats = [];
  const parties = [];
  for (let i = 0; i < nMat; i++) {
    const fin = place + 16 + u32(octets, place + 8);
    place += 16;
    const nom = hache();
    hache();
    hache();
    const frag = hache();
    place += 16;
    const choix = [...octets.subarray(place + 1, place + 7)];
    place += 8;
    const consts = Array.from({ length: 6 }, (_, k) => u32(octets, place + k * 4));
    place += 48 + 12 + 4 + 16 + 8 + 36 + 4 + 16;
    const nombreTextures = u32(octets, place);
    const tex = [];
    place += 4;
    for (let k = 0; k < nombreTextures; k++) {
      const nomTexture = hache();
      tex.push({
        nom: nomTexture,
        genre: octets[place + 1],
        sx: f32(octets, place + 2),
        sy: f32(octets, place + 6),
        r: f32(octets, place + 10),
        tx: f32(octets, place + 14),
        ty: f32(octets, place + 18),
        u: u32(octets, place + 22),
        v: u32(octets, place + 26),
      });
      place += 42;
    }
    saut();
    const tailleCommandes = u32(octets, place);
    const prio = octets.readInt32LE(place + 4);
    const rang = octets.readInt32LE(place + 12);
    const cmds = commandes(octets, place + 32, tailleCommandes >> 2);
    const programme = programmes.find((x) => x?.nom === frag);
    mats.push({
      frag,
      ...(programme ?? etages({})),
      nom,
      ...etat(cmds.reg),
      sources: cmds.uni[0] ?? [0, 0, 0, 0],
      consts,
      choix,
      tex,
      prio,
      rang,
    });
    place = fin;
  }
  for (let i = 0; i < nMail; i++) {
    const fin = place + 16 + u32(octets, place + 8);
    const nom = texte(octets, place + 20, 64);
    place += 16 + 4 + 0x40 + 4 + 32;
    const nombreSommets = u32(octets, place);
    place += 8 + 16;
    const cmd = [];
    for (let k = 0, nombreMailles = 1; k < nombreMailles; k++) {
      const longueur = u32(octets, place);
      nombreMailles = u32(octets, place + 8);
      cmd.push([place + 16, longueur >> 2]);
      place += 16 + longueur;
    }
    const subs = [];
    for (let k = 0; k < nombreSommets; k++) {
      place += 4;
      const longueur = u32(octets, place);
      const nomTexture = texte(octets, place + 4, longueur);
      place += 4 + longueur;
      const nombreOs = octets[place];
      const liste = [...octets.subarray(place + 1, place + 1 + nombreOs)];
      place += 32;
      subs.push({
        nom: nomTexture,
        liste,
        nb: u32(octets, place),
        lv: u32(octets, place + 8),
        li: u32(octets, place + 12),
      });
      place += 16;
    }
    subs.forEach((sousMaille, k) => {
      const cmds = commandes(octets, ...cmd[k * 3]);
      const registres = commandes(octets, ...cmd[k * 3 + 2]).reg;
      const adresse = place + sousMaille.lv;
      const gros = registres[0x227] >>> 31;
      const mat = mats.find((x) => x.nom === sousMaille.nom);
      const ECHELLES = [1 / 127, 1 / 255, 1 / 32767, 1];
      if (mat)
        parties.push({
          nom,
          mat,
          rang: mat.rang,
          prio: mat.prio,
          sommets: sommets(
            cmds,
            octets.subarray(place, adresse),
            sousMaille.nb,
            (n, g) => (n === 7 ? 1 : ECHELLES[g]),
            null,
            1 / 255,
          ),
          subs: [
            {
              rigide: false,
              os: sousMaille.liste,
              mode: (registres[0x25e] >>> 8) & 3,
              idx: Uint16Array.from({ length: registres[0x228] }, (_, j) =>
                gros ? u16(octets, adresse + j * 2) : octets[adresse + j],
              ),
            },
          ],
        });
      place = adresse + sousMaille.li;
    });
    place = fin;
  }
  return { os, parties };
}

function pose7(octets) {
  if (!octets || octets.length < 32 || u32(octets, 0) !== 0x60000) return null;
  let debutSquelette = 0;
  let tete = 0;
  let vis = 0;
  for (let i = 0; i < u32(octets, 4); i++) {
    const genre = u32(octets, 8 + i * 12);
    const adresse = u32(octets, 16 + i * 12);
    if (genre === 1) debutSquelette = adresse;
    if (!genre) tete = adresse;
    if (genre === 6) vis = adresse;
  }
  if (!debutSquelette) return null;
  const images = u32(octets, tete);
  const nombre = u32(octets, debutSquelette);
  const noms = [];
  let place = debutSquelette + 8;
  const suite = place + u32(octets, debutSquelette + 4);
  for (let i = 0; i < nombre; i++) {
    const longueur = octets[place];
    noms.push(texte(octets, place + 1, longueur));
    place += 1 + longueur;
  }
  place = suite;
  const pose = { [IMAGES]: images };
  for (const nom of noms) {
    let drapeaux = u32(octets, place);
    place += 8;
    const piste = (pose[nom] = { axe: !(drapeaux >>> 31) });
    for (let e = 0; e < 9; e++, drapeaux >>>= 3) {
      const mode = drapeaux & 7;
      let valeur = mode === 1 && e > 2 ? 0 : mode === 2 ? 1 : undefined;
      if (mode === 3) {
        valeur = f32(octets, place);
        place += 4;
      } else if (mode === 4 || mode === 5) {
        const nombreCles = u32(octets, place);
        const debutCles = place + 4;
        const cles = Array.from({ length: nombreCles }, (_, j) =>
          images > 255 ? u16(octets, debutCles + j * 2) : octets[debutCles + j],
        );
        place = (debutCles + nombreCles * (images > 255 ? 2 : 1) + 3) & ~3;
        const lu = place;
        if (mode === 5) {
          valeur = courbe(
            cles,
            (j) => f32(octets, lu + j * 8),
            (j) => f32(octets, lu + j * 8 + 4),
          );
          place += nombreCles * 8;
        } else {
          const court = (j, k) =>
            (u16(octets, lu + 16 + j * 4 + k * 2) / 65535) * f32(octets, lu + k * 8) +
            f32(octets, lu + 4 + k * 8);
          valeur = courbe(
            cles,
            (j) => court(j, 0),
            (j) => court(j, 1),
          );
          place += 16 + nombreCles * 4;
        }
      }
      if (valeur !== undefined) (piste["srt"[Math.floor(e / 3)]] ??= [])[e % 3] = valeur;
    }
  }
  // Maillages cachés à la première image (effets, membres rentrés).
  if (vis) {
    const nombreCles = u32(octets, vis);
    const visibles = [];
    let curseur = vis + 8;
    for (let i = 0; i < nombreCles; i++) {
      visibles.push(texte(octets, curseur + 1, octets[curseur]));
      curseur += 1 + octets[curseur];
    }
    curseur = vis + 8 + u32(octets, vis + 4);
    pose[CACHES] = new Set(
      visibles.filter((_, i) => !(octets[curseur + i * Math.ceil((images + 1) / 8)] & 1)),
    );
  }
  return pose;
}

module.exports = { textures7, programme7, modele7, pose7 };
