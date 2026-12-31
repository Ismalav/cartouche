// Ce qui change d'un système à l'autre. Les appels à macOS sont rangés dans mac/ : même nom de fichier et
// mêmes fonctions que la version Windows.
const MAC = process.platform === "darwin";

module.exports = { MAC };
