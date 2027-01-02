const path = require("path");
const { execFile } = require("child_process");

/** Les cartes graphiques, dans l'ordre de Vulkan. Lues à part : un pilote qui plante n'arrête pas l'appli. */
const lister = () =>
  new Promise((resoudre) =>
    execFile(
      process.execPath,
      [path.join(__dirname, "sonde-vulkan.cjs")],
      { env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" }, windowsHide: true, timeout: 10000 },
      (e, out) => {
        try {
          resoudre(JSON.parse(out));
        } catch {
          resoudre([]);
        }
      },
    ),
  );

/** Les façons de dessiner qu'Azahar propose sur ce système. */
const rendus = ["vulkan", "opengl"];

/** Les façons de dessiner que Cartouche propose pour les jeux DS. */
const rendusDs = ["opengl"];

module.exports = { lister, rendus, rendusDs };
