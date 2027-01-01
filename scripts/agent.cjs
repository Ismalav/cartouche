// Compile l'agent des émulateurs pour Mac (mac/agent.m) vers electron/agent.dylib, pour Apple Silicon et
// Intel. Il faut les outils en ligne de commande de Xcode : xcode-select --install
const { execFileSync } = require("child_process");
const path = require("path");
const racine = path.join(__dirname, "..");
const sortie = path.join(racine, "electron", "agent.dylib");

if (process.platform !== "darwin") throw new Error("L'agent ne se compile que sur un Mac.");
const lancer = (programme, ...args) => execFileSync(programme, args, { stdio: "inherit" });
lancer(
  "clang",
  ...["-dynamiclib", "-fobjc-arc", "-O2", "-Wall", "-Wextra", "-Wno-unused-parameter"],
  ...["-arch", "arm64", "-arch", "x86_64", "-mmacosx-version-min=14.0"],
  ...["Cocoa", "AudioToolbox", "QuartzCore"].flatMap((nom) => ["-framework", nom]),
  ...["-weak_framework", "ScreenCaptureKit"],
  path.join(racine, "mac", "agent.m"),
  ...["-o", sortie],
);
// Apple Silicon refuse un programme sans signature. Celle-ci, locale, ne demande aucun compte.
lancer("codesign", "--force", "--sign", "-", sortie);
console.log("Écrit :", path.relative(racine, sortie));
