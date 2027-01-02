const { contextBridge, ipcRenderer, webUtils } = require("electron");

contextBridge.exposeInMainWorld("cartouche", {
  action: (nom, ...args) => ipcRenderer.invoke("action", nom, ...args),
  cheminDe: (f) => webUtils.getPathForFile(f),
  surEtat: (f) => {
    ipcRenderer.on("etat", (_e, v) => f(v));
  },
  surFiche: (f) => {
    ipcRenderer.on("fiche", (_e, v) => f(v));
  },
  surManette: (f) => {
    ipcRenderer.on("manette", (_e, genre, lue) => f(genre, lue));
  },
  surSucces: (f) => {
    ipcRenderer.on("succes", (_e, rang) => f(rang));
  },
  surMessage: (f) => {
    ipcRenderer.on("message", (_e, v) => f(v));
  },
});
