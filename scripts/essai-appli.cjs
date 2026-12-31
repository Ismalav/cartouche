// Pilote la vraie appli par le protocole de débogage de Chromium. Usage : node scripts/essai-appli.cjs
// <scenario.cjs> [arguments]
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
if (!process.env.CARTOUCHE_DATA_DIR) throw new Error("CARTOUCHE_DATA_DIR est obligatoire pour les essais.");
/** Deux essais en même temps, par exemple pour un échange, prennent deux ports. */
const PORT = process.env.CARTOUCHE_PORT || 9333;
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const exe = process.env.CARTOUCHE_EXE; // pour essayer la version installée
  const appli = spawn(
    exe || require("electron"),
    [...(exe ? [] : [path.join(__dirname, "..")]), `--remote-debugging-port=${PORT}`],
    { stdio: "inherit" },
  );
  let page;
  for (let i = 0; i < 60 && !page; i++) {
    await attendre(300);
    try {
      page = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((x) => x.type === "page");
    } catch {}
  }
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => (socket.onopen = r));
  let numero = 0;
  const att = new Map();
  socket.onmessage = (m) => {
    const d = JSON.parse(m.data);
    att.get(d.id)?.(d.result ?? d);
  };
  const cdp = (method, params = {}) =>
    new Promise((r) => {
      att.set(++numero, r);
      socket.send(JSON.stringify({ id: numero, method, params }));
    });
  const js = async (expression) => {
    const reponse = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (reponse.exceptionDetails) throw new Error(reponse.exceptionDetails.exception?.description);
    return reponse.result.value;
  };
  const cliquer = (t) =>
    js(
      `(()=>{const b=[...document.querySelectorAll('dialog[open] button, button')].find(b=>b.textContent.trim().startsWith(${JSON.stringify(t)})&&!b.disabled); if(!b) throw new Error('Bouton absent : '+${JSON.stringify(t)}); b.click()})()`,
    );
  const image = async (f) =>
    fs.writeFileSync(f, Buffer.from((await cdp("Page.captureScreenshot", { format: "png" })).data, "base64"));
  const etat = async () => (await js("window.cartouche.action('etat')")).valeur;
  const jusqua = async (condition, s) => {
    for (let i = 0; i < s * 4; i++) {
      if (condition(await etat())) return true;
      await attendre(250);
    }
    return false;
  };
  await attendre(1000);
  try {
    await require(path.resolve(process.argv[2]))({
      appli,
      cdp,
      js,
      cliquer,
      image,
      etat,
      jusqua,
      attendre,
      args: process.argv.slice(3),
    });
  } catch (e) {
    console.error("ÉCHEC", e);
    process.exitCode = 1;
  }
  await cdp("Browser.close");
  await attendre(1000);
  appli.kill();
  process.exit();
})();
