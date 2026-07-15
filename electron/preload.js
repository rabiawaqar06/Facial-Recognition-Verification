const { contextBridge, ipcRenderer } = require("electron");

// Small, explicit bridge - the renderer never gets raw ipcRenderer access.
// Dragging itself is handled by CSS `-webkit-app-region: drag` on the top
// bar (see WidgetCard.jsx), not IPC - it's smoother and needs no round trip.
contextBridge.exposeInMainWorld("widgetAPI", {
  closeWindow: () => ipcRenderer.send("widget:close"),
  minimizeWindow: () => ipcRenderer.send("widget:minimize"),
  backendBaseUrl: "http://127.0.0.1:8000",
});
