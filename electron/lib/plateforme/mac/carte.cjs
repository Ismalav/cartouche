const os = require("os");

const VULKAN_1_1 = (1 << 22) | (1 << 12);
const INTEGREE = 1;

/** Metal choisit la carte tout seul, et Vulkan passe par lui : une seule carte suffit à le dire. */
const lister = async () => [
  { version: VULKAN_1_1, genre: INTEGREE, nom: os.cpus()[0]?.model.trim() ?? "Mac" },
];

/** Azahar n'a pas d'OpenGL sur Mac. */
const rendus = ["vulkan"];

module.exports = { lister, rendus };
