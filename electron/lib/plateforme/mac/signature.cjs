const { execFile } = require("child_process");

/**
 * La signature officielle de mGBA interdit à macOS d'y charger l'agent de Cartouche. Notre copie en reçoit
 * une autre, valable sur ce Mac seulement. L'empreinte du fichier téléchargé a été vérifiée juste avant.
 */
const signer = (application) =>
  new Promise((resoudre, non) =>
    execFile("/usr/bin/codesign", ["--force", "--sign", "-", application], (erreur) =>
      erreur ? non(erreur) : resoudre(),
    ),
  );

module.exports = { signer };
