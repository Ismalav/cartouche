// Lancé à part : liste les cartes graphiques dans l'ordre de Vulkan, celui qu'utilise Azahar. Si un
// pilote plante, l'appli n'est pas touchée.
const koffi = require("koffi");
const vk = koffi.load(process.platform === "linux" ? "libvulkan.so.1" : "vulkan-1.dll");
const creer = vk.func("int32_t __stdcall vkCreateInstance(void* ci, void* a, _Out_ void** i)");
const lister = vk.func("int32_t __stdcall vkEnumeratePhysicalDevices(void* i, _Inout_ uint32_t* n, void* t)");
const props = vk.func("void __stdcall vkGetPhysicalDeviceProperties(void* c, void* p)");
const creation = Buffer.alloc(64);
creation.writeUInt32LE(1, 0); // VkInstanceCreateInfo vide
const i = [null];
const nombre = [0];
if (creer(creation, null, i) !== 0) process.exit(1);
lister(i[0], nombre, null);
const t = Buffer.alloc(8 * nombre[0]);
lister(i[0], nombre, t);
const cartes = [];

for (let k = 0; k < nombre[0]; k++) {
  const proprietes = Buffer.alloc(1024);
  props(t.readBigUInt64LE(k * 8), proprietes);
  cartes.push({
    version: proprietes.readUInt32LE(0),
    genre: proprietes.readUInt32LE(16),
    nom: proprietes.toString("utf8", 20, proprietes.indexOf(0, 20)),
  });
}

console.log(JSON.stringify(cartes));
process.exit(0);
