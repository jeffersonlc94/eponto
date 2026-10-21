const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("api", {
  call: (action, data) => ipcRenderer.invoke("request", action, data),
});
