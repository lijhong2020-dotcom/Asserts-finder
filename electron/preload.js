const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("assetFinderDesktop", {
  platform: process.platform,
  writeSvgToClipboard: (svg) => ipcRenderer.invoke("clipboard:write-svg", svg),
  writePngToClipboard: (arrayBuffer) => ipcRenderer.invoke("clipboard:write-png", arrayBuffer),
  toggleAlwaysOnTop: () => ipcRenderer.invoke("window:toggle-always-on-top"),
});
