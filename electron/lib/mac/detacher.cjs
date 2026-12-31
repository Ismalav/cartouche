// Lance un programme sans rester son parent. Azahar regarde qui l'a lancé : si ce n'est pas macOS, il
// affiche un avertissement qui bloque le démarrage du jeu et sa fermeture (citra_qt.cpp, apple_utils.cpp).
const { spawnSync } = require("child_process");
const { EventEmitter } = require("events");

/** Le shell s'arrête aussitôt : macOS adopte le programme. */
const SCRIPT = '"$0" "$@" </dev/null >/dev/null 2>&1 & echo $!';

const vivant = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

/** Comme « spawn », pour ce que Cartouche utilise : pid, kill, et les événements « error » et « exit ». */
function detacher(programme, args, { cwd, env }) {
  const proc = new EventEmitter();
  const { stdout } = spawnSync("/bin/sh", ["-c", SCRIPT, programme, ...args], { cwd, env, encoding: "utf8" });
  proc.pid = Number(stdout) || undefined;
  proc.kill = (signal) => {
    try {
      return !!proc.pid && process.kill(proc.pid, signal);
    } catch {
      return false;
    }
  };
  if (!proc.pid) {
    setImmediate(() => proc.emit("error", new Error("Lancement impossible")));
    return proc;
  }
  const veille = setInterval(() => {
    if (vivant(proc.pid)) return;
    clearInterval(veille);
    proc.emit("exit");
  }, 200);
  return proc;
}

module.exports = { detacher };
